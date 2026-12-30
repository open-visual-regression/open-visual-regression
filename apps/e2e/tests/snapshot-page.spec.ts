import { expect, test } from "./fixtures";
import { ingestStorybook } from "./support/ingest";

test.describe("Snapshot page", () => {
  test("should show the screenshot on its own and link to it in its build", async ({
    page,
    seed,
    seedClient,
    snapshotPage,
    snapshotReviewPage,
  }) => {
    const { projectId, buildId, snapshotId } = seed.reviewable;
    const { build } = await seedClient.builds.getOne({ buildId });

    await snapshotPage.goto(snapshotId);

    await expect(snapshotPage.images()).toHaveCount(1);
    await expect(snapshotPage.approveButton()).toHaveCount(0);
    await snapshotPage.expandSidebar();
    await expect(snapshotPage.sidebarTabs()).toHaveText(["History", "Insights", "Logs"]);

    await snapshotPage.buildLink(build.name ?? build.commitSha.slice(0, 7)).click();

    await expect(page).toHaveURL(
      new RegExp(`/projects/${projectId}/builds/${buildId}/snapshots/${snapshotId}$`),
    );
    await expect(snapshotReviewPage.approveButton()).toBeVisible();
  });

  test("should open a snapshot in its build from the duration chart with the keyboard", async ({
    page,
    seedClient,
    smallStorybookDir,
    snapshotPage,
  }) => {
    const { projectId } = await seedClient.projects.add({
      projectName: `E2E Insights ${Date.now()}`,
      projectDescription: "Project used by the insights E2E test",
      gitMainBranch: "main",
    });
    const { key } = await seedClient.apiKeys.create({ projectId, name: "e2e-insights" });
    const build = await ingestStorybook({
      apiKey: key,
      branch: "main",
      storybookDir: smallStorybookDir,
    });
    expect(build.exitCode, build.stderr).toBe(0);
    const { snapshots } = await seedClient.snapshots.list({ projectIds: [projectId], limit: 1 });
    const snapshotId = snapshots[0]!.id;

    await snapshotPage.goto(snapshotId);
    await snapshotPage.openInsights();
    await snapshotPage.durationChart().focus();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(
      new RegExp(`/projects/${projectId}/builds/[^/]+/snapshots/${snapshotId}$`),
    );
  });
});
