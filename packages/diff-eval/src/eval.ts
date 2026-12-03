import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { chromium, type Browser, type Page } from "playwright";

import { newPage } from "@ovr/capture-browser/browser";
import { collectLayout } from "@ovr/capture-browser/layout";
import { cropMask, diffPixels } from "@ovr/diff-analysis/inPlace";

import { composePair, decodePng } from "./compose";
import { ENGINES, type Capture, type EngineMarks, type EngineName } from "./engines";
import {
  freezePage,
  MUTATION_TYPES,
  mutate,
  nextFrames,
  snapshotTruth,
  type Mutation,
} from "./inPage";
import { groundTruth, scoreCase, scoreSide, type CaseScore, type GroundTruth } from "./score";
import { serveStorybook, type Storybook } from "./storybook";

const { values } = parseArgs({
  options: {
    storybook: { type: "string", multiple: true, default: [] },
    widths: { type: "string", default: "1280,375" },
    seed: { type: "string", default: "1" },
    cases: { type: "string", default: "2" },
    limit: { type: "string" },
    filter: { type: "string" },
    engine: { type: "string", multiple: true },
    out: { type: "string", default: "out" },
    concurrency: { type: "string", default: "4" },
    worst: { type: "string", default: "40" },
  },
});

const engines = (values.engine ?? Object.keys(ENGINES)) as EngineName[];
const widths = values.widths.split(",").map(Number);
const casesPerStory = Number(values.cases);
const seed = Number(values.seed);

type Job = { storybook: Storybook; storyId: string; width: number };

type CaseResult = {
  storybook: string;
  storyId: string;
  width: number;
  mutation: Mutation;
  changedPixels: number;
  truth: GroundTruth;
  scores: Record<string, CaseScore & { ms: number }>;
  marks: Record<string, EngineMarks>;
  images: { baseline: Capture["image"]; current: Capture["image"] } | null;
};

const hash = (text: string) =>
  Array.from(text).reduce(
    (value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  );

const load = async (page: Page, job: Job) => {
  await page.goto(`${job.storybook.origin}/iframe.html?id=${job.storyId}&viewMode=story`, {
    waitUntil: "networkidle",
    timeout: 30_000,
  });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate(freezePage);
};

const capture = async (page: Page): Promise<Capture> => {
  const image = decodePng(await page.screenshot({ fullPage: true, animations: "disabled" }));
  return { image, layout: await collectLayout(page, { fullPage: true }) };
};

const runCase = async (page: Page, job: Job, index: number): Promise<CaseResult | string> => {
  const caseSeed = hash(`${seed}|${job.storybook.name}|${job.storyId}|${job.width}|${index}`);
  await load(page, job);
  const before = await capture(page);
  const truthBefore = await page.evaluate(snapshotTruth);
  const types = [0, 1, 2].map(
    (attempt) => MUTATION_TYPES[(caseSeed + attempt * 7) % MUTATION_TYPES.length]!,
  );
  const mutation = await types.reduce<Promise<Mutation | null>>(
    async (found, type) => (await found) ?? page.evaluate(mutate, { type, seed: caseSeed }),
    Promise.resolve(null),
  );
  if (!mutation) {
    return "no target";
  }
  await page.evaluate(nextFrames);
  const after = await capture(page);
  const truthAfter = await page.evaluate(snapshotTruth);
  const plain = diffPixels(before.image, after.image);
  if (plain.count === 0) {
    return "invisible";
  }
  const truth = groundTruth(mutation, truthBefore, truthAfter);
  const changed = {
    baseline: cropMask(plain.mask, plain.width, before.image).mask,
    current: cropMask(plain.mask, plain.width, after.image).mask,
  };
  const outcomes = engines.map((engine) => {
    const started = performance.now();
    const marks = ENGINES[engine](before, after);
    const ms = performance.now() - started;
    const side = (name: "baseline" | "current") =>
      scoreSide(
        marks[name],
        truth[name],
        truth.twins[name],
        truth.movedOnly[name],
        changed[name],
        (name === "baseline" ? before : after).image.width,
        (name === "baseline" ? before : after).image.height,
      );
    const score = scoreCase(
      side("baseline"),
      side("current"),
      truth,
      marks.baseline.length + marks.current.length,
    );
    return { engine, marks, score: { ...score, ms } };
  });
  return {
    storybook: job.storybook.name,
    storyId: job.storyId,
    width: job.width,
    mutation,
    changedPixels: plain.count,
    truth,
    scores: Object.fromEntries(outcomes.map(({ engine, score }) => [engine, score])),
    marks: Object.fromEntries(outcomes.map(({ engine, marks }) => [engine, marks])),
    images: { baseline: before.image, current: after.image },
  };
};

const runJob = async (browser: Browser, job: Job) => {
  const context = await browser.newContext({
    viewport: { width: job.width, height: 800 },
    deviceScaleFactor: 1,
  });
  const page = await newPage(context);
  try {
    await load(page, job);
    const first = await capture(page);
    const second = await capture(page);
    if (diffPixels(first.image, second.image).count > 0) {
      return { results: [], skipped: ["unstable"] };
    }
    const outcomes = await Array.from({ length: casesPerStory }, (_, index) => index).reduce<
      Promise<(CaseResult | string)[]>
    >(
      async (done, index) => [
        ...(await done),
        await runCase(page, job, index).catch((err: Error) => err.message),
      ],
      Promise.resolve([]),
    );
    return {
      results: outcomes.filter((outcome): outcome is CaseResult => typeof outcome !== "string"),
      skipped: outcomes.filter((outcome): outcome is string => typeof outcome === "string"),
    };
  } catch (err) {
    return { results: [], skipped: [(err as Error).message.split("\n")[0]!] };
  } finally {
    await context.close();
  }
};

const percent = (part: number, total: number) =>
  total === 0 ? "–" : `${Math.round((part / total) * 100)}%`;
const median = (numbers: number[]) =>
  numbers.length === 0 ? 0 : [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)]!;
const quantile = (numbers: number[], share: number) =>
  numbers.length === 0
    ? 0
    : [...numbers].sort((a, b) => a - b)[
        Math.min(numbers.length - 1, Math.floor(numbers.length * share))
      ]!;

const table = (results: CaseResult[]) => {
  const header =
    "| engine | mutation | cases | clean | miss | paired | false marks | moved-only marked | blank | coverage | spill p50 | fragments p50 | ms p50 | ms p95 |";
  const divider = `|${header
    .split("|")
    .slice(1, -1)
    .map(() => "---")
    .join("|")}|`;
  const groups = [...MUTATION_TYPES, "all"] as const;
  const rows = engines.flatMap((engine) =>
    groups
      .map((group) => {
        const cases = results.filter((result) => group === "all" || result.mutation.type === group);
        const scores = cases.map((result) => result.scores[engine]!);
        const pairedCases = scores.filter((score) => score.paired !== null);
        const coverages = scores.flatMap((score) =>
          score.coverage === null ? [] : [score.coverage],
        );
        return cases.length === 0
          ? null
          : `| ${engine} | ${group} | ${cases.length} | ${percent(scores.filter((score) => score.clean).length, scores.length)} | ${percent(scores.filter((score) => score.miss).length, scores.length)} | ${percent(pairedCases.filter((score) => score.paired).length, pairedCases.length)} | ${percent(scores.filter((score) => score.falseMarks > 0).length, scores.length)} | ${percent(scores.filter((score) => score.movedOnly).length, scores.length)} | ${percent(scores.filter((score) => score.blank).length, scores.length)} | ${percent(
              coverages.reduce((sum, value) => sum + value, 0),
              coverages.length,
            )} | ${median(scores.map((score) => score.spill)).toFixed(2)} | ${median(scores.map((score) => score.fragments))} | ${Math.round(median(scores.map((score) => score.ms)))} | ${Math.round(
              quantile(
                scores.map((score) => score.ms),
                0.95,
              ),
            )} |`;
      })
      .filter((row): row is string => row !== null),
  );
  return [header, divider, ...rows].join("\n");
};

const severity = (score: CaseScore) =>
  (score.blank ? 1000 : 0) +
  (score.miss ? 500 : 0) +
  (score.paired === false ? 200 : 0) +
  score.falseMarks * 10 +
  (score.movedOnly ? 5 : 0);

const main = async () => {
  if (values.storybook.length === 0) {
    throw new Error("Pass at least one --storybook <storybook-static directory>.");
  }
  const storybooks = await Promise.all(values.storybook.map(serveStorybook));
  const filter = values.filter ? new RegExp(values.filter) : null;
  const jobs = storybooks.flatMap((storybook) =>
    storybook.storyIds
      .filter((storyId) => !filter || filter.test(storyId))
      .slice(0, values.limit ? Number(values.limit) : undefined)
      .flatMap((storyId) => widths.map((width) => ({ storybook, storyId, width }))),
  );
  const browser = await chromium.launch();
  const queue = [...jobs];
  const results: CaseResult[] = [];
  const skipped: string[] = [];
  const engine = engines.includes("elements") ? "elements" : engines[0]!;
  const limitWorst = Number(values.worst);
  const worst: CaseResult[] = [];
  const keep = (result: CaseResult) => {
    results.push({ ...result, images: null, marks: {} });
    if (severity(result.scores[engine]!) > 0) {
      worst.push(result);
      worst.sort((a, b) => severity(b.scores[engine]!) - severity(a.scores[engine]!));
      worst.splice(limitWorst);
    }
  };
  const work = async (): Promise<void> => {
    const job = queue.shift();
    if (!job) {
      return;
    }
    const outcome = await runJob(browser, job);
    outcome.results.forEach(keep);
    skipped.push(...outcome.skipped.map((reason) => `${job.storyId}@${job.width}: ${reason}`));
    process.stdout.write(
      `\r${jobs.length - queue.length}/${jobs.length} stories, ${results.length} cases`,
    );
    return work();
  };
  await Promise.all(Array.from({ length: Number(values.concurrency) }, work));
  await browser.close();
  storybooks.forEach((storybook) => storybook.close());
  process.stdout.write("\n");

  const report = table(results);
  console.log(report);
  console.log(
    `\nskipped ${skipped.length}: ${[...new Set(skipped.map((line) => line.split(": ")[1]))].join(", ")}`,
  );

  const out = path.resolve(values.out);
  await rm(out, { recursive: true, force: true });
  await mkdir(path.join(out, "worst"), { recursive: true });
  const lines = await Promise.all(
    worst.map(async (result, rank) => {
      const file = `${String(rank).padStart(3, "0")}-${result.mutation.type}-${result.storyId}-${result.width}.png`;
      await writeFile(
        path.join(out, "worst", file),
        composePair(
          result.images!.baseline,
          result.images!.current,
          result.marks[engine]!,
          result.truth,
        ),
      );
      const score = result.scores[engine]!;
      return `- ${file}: ${result.mutation.detail} — miss ${score.miss}, paired ${score.paired}, false ${score.falseMarks}, moved-only ${score.movedOnly}, blank ${score.blank}`;
    }),
  );
  await writeFile(
    path.join(out, "report.md"),
    `${report}\n\n## Worst cases (${engine})\n\n${lines.join("\n")}\n`,
  );
  await writeFile(
    path.join(out, "cases.json"),
    JSON.stringify(results.map(({ images: _images, marks: _marks, ...rest }) => rest)),
  );
  console.log(`wrote ${path.join(out, "report.md")}`);
};

await main();
