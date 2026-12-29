import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, test } from "./fixtures";
import { ingestStorybook, STORYBOOK_DIR } from "./support/ingest";

// Every snapshot renders differently, standing in for the change the bottom pull request makes.
const restyleStorybook = async (dir: string): Promise<string> => {
  const restyled = path.join(dir, "storybook-restyled");
  await cp(STORYBOOK_DIR, restyled, { recursive: true });
  const iframe = path.join(restyled, "iframe.html");
  const html = await readFile(iframe, "utf-8");
  await writeFile(
    iframe,
    html.replace("</head>", "<style>body { box-shadow: inset 0 0 0 8px #e11d48; }</style></head>"),
  );
  return restyled;
};

test("a stacked pull request only shows its own changes", async ({ buildPage, seedClient }) => {
  test.setTimeout(15 * 60 * 1000);

  const { projectId } = await seedClient.projects.add({
    projectName: `E2E Stacked Branch ${Date.now()}`,
    projectDescription: "Project used by the stacked branch E2E test",
    gitMainBranch: "main",
  });
  const { key: apiKey } = await seedClient.apiKeys.create({
    projectId,
    name: "e2e-stacked-branch",
  });

  const repo = await mkdtemp(path.join(tmpdir(), "ovr-e2e-stacked-branch-"));
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: repo, encoding: "utf-8" }).trim();
  const commit = async (branch: string): Promise<string> => {
    await writeFile(path.join(repo, "CHANGES.md"), branch);
    git("add", "-A");
    git("commit", "-q", "-m", branch);
    git("update-ref", `refs/remotes/origin/${branch}`, "HEAD");
    return git("rev-parse", "HEAD");
  };

  try {
    git("init", "-q", "-b", "main");
    git("config", "user.email", "e2e@ovr.test");
    git("config", "user.name", "E2E");
    git("config", "commit.gpgsign", "false");
    const restyled = await restyleStorybook(repo);

    const mainSha = await commit("main");
    const main = await ingestStorybook({ apiKey, branch: "main", commitSha: mainSha, cwd: repo });
    expect(main.exitCode, main.stderr).toBe(0);

    git("checkout", "-q", "-b", "feature/bottom");
    const bottomSha = await commit("feature/bottom");
    const bottom = await ingestStorybook({
      apiKey,
      branch: "feature/bottom",
      baseBranch: "main",
      commitSha: bottomSha,
      cwd: repo,
      storybookDir: restyled,
    });
    expect(bottom.stderr + bottom.stdout).toMatch(/needs review/i);

    git("checkout", "-q", "-b", "feature/top");
    const topSha = await commit("feature/top");
    const top = await ingestStorybook({
      apiKey,
      branch: "feature/top",
      baseBranch: "feature/bottom",
      commitSha: topSha,
      cwd: repo,
      storybookDir: restyled,
    });
    expect(top.exitCode, top.stdout + top.stderr).toBe(0);

    const { builds } = await seedClient.builds.list({ projectIds: [projectId] });
    const bottomBuildId = builds.find((build) => build.commitSha === bottomSha)?.id;
    const topBuildId = builds.find((build) => build.commitSha === topSha)?.id;
    expect(topBuildId).toBeDefined();

    await buildPage.goto(projectId, topBuildId!);
    await expect(buildPage.status()).toHaveText("unchanged");
    await expect(buildPage.baseBuildLink("feature/bottom", bottomSha.slice(0, 7))).toHaveAttribute(
      "href",
      `/projects/${projectId}/builds/${bottomBuildId}`,
    );
  } finally {
    await rm(repo, { recursive: true, force: true });
  }
});
