import { createHash } from "node:crypto";
import { access, copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";

import type {
  JSONReport,
  JSONReportSuite,
  JSONReportTest,
  JSONReportTestResult,
} from "playwright/types/testReporter";

import { MAX_REPLAY_ERROR_LENGTH, type ReplaySchema } from "@ovr/api/contracts/builds";

const MAX_LABEL_LENGTH = 255;
const MAX_BROWSER_LENGTH = 50;

type Attachment = JSONReportTestResult["attachments"][number];

type ReportedTest = JSONReportTest & { file: string; titles: string[] };

export type Replay = Omit<ReplaySchema, "videoFile" | "imageFile" | "traceFile"> & {
  videoPath: string | null;
  screenshotPath: string | null;
  tracePath: string | null;
};

export type ReplayReport = {
  replays: Replay[];
  failedTests: string[];
  testsWithoutVideo: number;
  errors: string[];
};

const listTests = (suite: JSONReportSuite, parentTitles: string[] = []): ReportedTest[] => [
  ...suite.specs.flatMap((spec) =>
    spec.tests.map((test) => ({
      ...test,
      file: spec.file,
      titles: [...parentTitles, spec.title],
    })),
  ),
  ...(suite.suites ?? []).flatMap((child) => listTests(child, [...parentTitles, child.title])),
];

const parseReport = (contents: string): JSONReport | null => {
  try {
    const report = JSON.parse(contents);
    return Array.isArray(report?.suites) && Array.isArray(report.errors) ? report : null;
  } catch {
    return null;
  }
};

const readReport = async (reportPath: string): Promise<JSONReport> => {
  const contents = await readFile(reportPath, "utf-8").catch((cause: unknown) => {
    throw new Error(`Could not read the Playwright report at ${reportPath}`, { cause });
  });

  const report = parseReport(contents);

  if (!report) {
    throw new Error(
      `${reportPath} isn't a report from Playwright's JSON reporter. Add ["json", { outputFile: "${reportPath}" }] to \`reporter\` in your Playwright config.`,
    );
  }

  return report;
};

const truncate = (text: string, maxLength = MAX_LABEL_LENGTH): string =>
  text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;

const getTitle = ({ file, titles }: ReportedTest): string =>
  [file.replace(/(\.(spec|test))?\.[cm]?[jt]sx?$/, ""), ...titles.slice(0, -1)].join("/");

const getRunTimes = (test: ReportedTest): Pick<Replay, "startedAt" | "completedAt"> => {
  const result = test.results.at(-1);

  if (!result?.startTime) {
    return {};
  }

  return {
    startedAt: result.startTime,
    completedAt: new Date(Date.parse(result.startTime) + result.duration).toISOString(),
  };
};

const getTestId = ({ projectName, file, titles }: ReportedTest): string =>
  createHash("sha256")
    .update(JSON.stringify([projectName, file, ...titles]))
    .digest("hex");

const findAttachmentPath = (
  test: ReportedTest,
  isMatch: (attachment: Attachment) => boolean,
): string | undefined =>
  test.results.at(-1)?.attachments.find((attachment) => attachment.path && isMatch(attachment))
    ?.path;

const findVideoPath = (test: ReportedTest): string | undefined =>
  findAttachmentPath(test, ({ name }) => name === "video");

const findScreenshotPath = (test: ReportedTest): string | undefined =>
  findAttachmentPath(
    test,
    ({ name, path: file = "" }) =>
      name === "screenshot" && /^test-(finished|failed)-1\.png$/.test(path.basename(file)),
  );

const findTracePath = (test: ReportedTest): string | undefined =>
  findAttachmentPath(test, ({ name }) => name === "trace");

const getErrorMessage = (test: ReportedTest): string | undefined => {
  if (test.status !== "unexpected") {
    return undefined;
  }

  const result = test.results.at(-1);
  const message = result?.errors.map((error) => error.message).join("\n\n");

  return stripVTControlCharacters(message || `The test ${result?.status ?? "failed"}`)
    .trim()
    .slice(0, MAX_REPLAY_ERROR_LENGTH);
};

const formatTest = ({ projectName, file, titles }: ReportedTest): string =>
  [projectName ? `[${projectName}]` : null, file, ...titles].filter(Boolean).join(" › ");

const assertFilesExist = async (replays: Replay[]): Promise<void> => {
  const files = replays
    .flatMap(({ videoPath, screenshotPath, tracePath }) => [videoPath, screenshotPath, tracePath])
    .filter((file) => file !== null);
  const missing = (
    await Promise.all(
      files.map((file) =>
        access(file).then(
          () => [],
          () => [file],
        ),
      ),
    )
  ).flat();

  if (missing.length > 0) {
    throw new Error(
      `${missing.length} of the report's files are missing, so nothing was uploaded. Upload from the machine that ran the tests. Missing files:\n${missing.map((file) => `  ${file}`).join("\n")}`,
    );
  }
};

export const readReplays = async (reportPath: string): Promise<ReplayReport> => {
  const report = await readReport(reportPath);

  const errors = report.errors.map(({ message }) =>
    stripVTControlCharacters(message ?? "unknown error"),
  );
  const tests = report.suites
    .flatMap((suite) => listTests(suite))
    .filter((test) => test.status !== "skipped");
  const failed = tests.filter((test) => test.status === "unexpected");
  const uploaded = tests.filter((test) => test.status === "unexpected" || findVideoPath(test));
  const replays = uploaded.map((test) => ({
    id: getTestId(test),
    title: truncate(getTitle(test)),
    name: truncate(test.titles.at(-1) ?? test.file),
    browser: test.projectName ? truncate(test.projectName, MAX_BROWSER_LENGTH) : undefined,
    ...getRunTimes(test),
    videoPath: findVideoPath(test) ?? null,
    screenshotPath: findScreenshotPath(test) ?? null,
    tracePath: findTracePath(test) ?? null,
    errorMessage: getErrorMessage(test),
  }));

  if (tests.length === 0) {
    throw new Error(
      ["The report has no tests, so there is nothing to upload.", ...errors].join("\n"),
    );
  }

  if (replays.length === 0) {
    throw new Error(
      "The report has no tests with a video. Turn on `video` under `use` in your Playwright config.",
    );
  }

  await assertFilesExist(replays);

  return {
    replays: [...new Map(replays.map((replay) => [replay.id, replay])).values()],
    failedTests: failed.map(formatTest),
    testsWithoutVideo: tests.length - replays.length,
    errors,
  };
};

const copyInto = async (
  dir: string,
  source: string | null,
  name: string,
): Promise<string | undefined> => {
  if (!source) {
    return undefined;
  }

  await copyFile(source, path.join(dir, name));
  return name;
};

export const withReplayFiles = async <T>(
  replays: Replay[],
  upload: (dir: string, files: ReplaySchema[]) => Promise<T>,
): Promise<T> => {
  const dir = await mkdtemp(path.join(tmpdir(), "ovr-replays-"));

  try {
    const files = await Promise.all(
      replays.map(async ({ videoPath, screenshotPath, tracePath, ...replay }, index) => ({
        ...replay,
        videoFile: await copyInto(dir, videoPath, `${index}.webm`),
        imageFile: await copyInto(dir, screenshotPath, `${index}.png`),
        traceFile: await copyInto(dir, tracePath, `${index}.zip`),
      })),
    );
    return await upload(dir, files);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
