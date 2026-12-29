import { expect, test } from "./fixtures";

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
});
