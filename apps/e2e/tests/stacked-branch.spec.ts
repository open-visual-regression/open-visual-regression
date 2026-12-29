import { expect, test } from "./fixtures";
import { ingestStorybook } from "./support/ingest";

test("a stacked pull request only shows its own changes", async ({
  buildPage,
  gitRepo,
  restyledStorybookDir,
  seedClient,
}) => {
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

  const mainSha = gitRepo.commit("main");
  gitRepo.publish("main");
  const main = await ingestStorybook({
    apiKey,
    branch: "main",
    commitSha: mainSha,
    cwd: gitRepo.dir,
  });
  expect(main.exitCode, main.stderr).toBe(0);

  gitRepo.git("checkout", "-q", "-b", "feature/bottom");
  const bottomSha = gitRepo.commit("feature/bottom");
  gitRepo.publish("feature/bottom");
  const bottom = await ingestStorybook({
    apiKey,
    branch: "feature/bottom",
    baseBranch: "main",
    commitSha: bottomSha,
    cwd: gitRepo.dir,
    storybookDir: restyledStorybookDir,
  });
  expect(bottom.stderr + bottom.stdout).toMatch(/needs review/i);

  gitRepo.git("checkout", "-q", "-b", "feature/top");
  const topSha = gitRepo.commit("feature/top");
  gitRepo.publish("feature/top");
  const top = await ingestStorybook({
    apiKey,
    branch: "feature/top",
    baseBranch: "feature/bottom",
    commitSha: topSha,
    cwd: gitRepo.dir,
    storybookDir: restyledStorybookDir,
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
});
