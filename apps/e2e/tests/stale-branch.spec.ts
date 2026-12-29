import { expect, test } from "./fixtures";
import { ingestStorybook } from "./support/ingest";

test("a branch that's behind main only shows its own changes", async ({
  buildPage,
  gitRepo,
  restyledStorybookDir,
  seedClient,
  snapshotReviewPage,
}) => {
  test.setTimeout(15 * 60 * 1000);

  const { projectId } = await seedClient.projects.add({
    projectName: `E2E Stale Branch ${Date.now()}`,
    projectDescription: "Project used by the stale branch E2E test",
    gitMainBranch: "main",
  });
  const { key: apiKey } = await seedClient.apiKeys.create({ projectId, name: "e2e-stale-branch" });

  const mergeBase = gitRepo.commit("main before the restyle");
  const cut = await ingestStorybook({
    apiKey,
    branch: "main",
    commitSha: mergeBase,
    cwd: gitRepo.dir,
  });
  expect(cut.exitCode, cut.stderr).toBe(0);

  const restyle = gitRepo.commit("restyle every snapshot on main");
  const mainAfter = await ingestStorybook({
    apiKey,
    branch: "main",
    commitSha: restyle,
    cwd: gitRepo.dir,
    storybookDir: restyledStorybookDir,
  });
  expect(mainAfter.exitCode, mainAfter.stderr).toBe(0);

  gitRepo.git("checkout", "-q", "-b", "feature/behind-main", mergeBase);
  const branchHead = gitRepo.commit("a branch cut before the restyle");
  const branch = await ingestStorybook({
    apiKey,
    branch: "feature/behind-main",
    commitSha: branchHead,
    cwd: gitRepo.dir,
  });

  expect(branch.exitCode, branch.stdout + branch.stderr).toBe(0);
  expect(branch.stdout).toContain("Build passed.");

  const { builds } = await seedClient.builds.list({ projectIds: [projectId] });
  const branchBuildId = builds.find((build) => build.commitSha === branchHead)?.id;
  const mergeBaseBuildId = builds.find((build) => build.commitSha === mergeBase)?.id;
  expect(branchBuildId).toBeDefined();

  await buildPage.goto(projectId, branchBuildId!);
  await expect(buildPage.status()).toHaveText("unchanged");
  await expect(buildPage.comparedBuildLink("main", mergeBase.slice(0, 7))).toHaveAttribute(
    "href",
    `/projects/${projectId}/builds/${mergeBaseBuildId}`,
  );

  gitRepo.git("checkout", "-q", "-b", "feature/own-change", mergeBase);
  const ownChange = gitRepo.commit("a branch that restyles every snapshot itself");
  const changedBranch = await ingestStorybook({
    apiKey,
    branch: "feature/own-change",
    commitSha: ownChange,
    cwd: gitRepo.dir,
    storybookDir: restyledStorybookDir,
  });

  expect(changedBranch.exitCode).not.toBe(0);
  expect(changedBranch.stderr + changedBranch.stdout).toMatch(/needs review/i);

  const { builds: afterChange } = await seedClient.builds.list({ projectIds: [projectId] });
  const changedBuildId = afterChange.find((build) => build.commitSha === ownChange)!.id;
  const {
    snapshots: [changed],
  } = await seedClient.snapshots.list({
    buildId: changedBuildId,
    statuses: ["needs_review"],
    limit: 1,
  });
  expect(changed).toBeDefined();

  await snapshotReviewPage.goto(projectId, changedBuildId, changed!.id);
  for (const view of ["baseline", "new", "diff"] as const) {
    await expect
      .poll(() => snapshotReviewPage.imageWidth(snapshotReviewPage.image(view, changed!)))
      .toBeGreaterThan(0);
  }
});
