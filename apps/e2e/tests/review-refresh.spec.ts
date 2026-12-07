import { expect, test } from "./fixtures";
import { seedReviewableSnapshot } from "./support/seedReviewableSnapshot";

test.describe("Review refresh", () => {
  test("should show a snapshot's new status on the build page after reviewing it and going back", async ({
    page,
    buildPage,
    seedClient,
    smallStorybookDir,
    snapshotReviewPage,
  }) => {
    const reviewable = await seedReviewableSnapshot(seedClient, smallStorybookDir);

    await buildPage.goto(reviewable.projectId, reviewable.buildId);
    await expect(buildPage.snapshotCard(reviewable, "needs review")).toBeVisible();

    await buildPage.snapshotCard(reviewable).click();
    await page.waitForURL(`**/snapshots/${reviewable.snapshotId}`);
    await snapshotReviewPage.approveButton().click();
    // Approving moves on to the next snapshot. The router keeps the page it leaves
    // mounted but hidden, so finding "back" before the move would pick that copy.
    await page.waitForURL((url) => !url.pathname.endsWith(reviewable.snapshotId));

    await buildPage.backButton().click();
    await page.waitForURL(`**/builds/${reviewable.buildId}`);

    await expect(buildPage.snapshotCard(reviewable, "approved")).toBeVisible();
  });

  test("should let you change your vote after approving, moving on, and going back", async ({
    page,
    seedClient,
    smallStorybookDir,
    snapshotReviewPage,
  }) => {
    const reviewable = await seedReviewableSnapshot(seedClient, smallStorybookDir);

    await snapshotReviewPage.goto(reviewable.projectId, reviewable.buildId, reviewable.snapshotId);
    // Holding the vote back lets the move to the next snapshot finish first, which hides
    // this page while the vote is still in flight.
    await page.route("**/*", async (route) => {
      if (route.request().headers()["next-action"]) {
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
      await route.continue();
    });
    await snapshotReviewPage.approveButton().click();
    await page.waitForURL((url) => !url.pathname.endsWith(reviewable.snapshotId));

    await snapshotReviewPage.prevButton().click();
    await page.waitForURL(`**/snapshots/${reviewable.snapshotId}`);

    await expect(snapshotReviewPage.approvedButton()).toBeVisible();
    await expect(snapshotReviewPage.rejectButton()).toBeEnabled();
  });

  test("should update the badge and the cards when rejecting all on a settled build", async ({
    buildPage,
    seedClient,
    smallStorybookDir,
  }) => {
    const reviewable = await seedReviewableSnapshot(seedClient, smallStorybookDir);

    await buildPage.goto(reviewable.projectId, reviewable.buildId);
    await buildPage.approveAllButton().click();
    await expect(buildPage.approvedButton()).toBeVisible();

    await buildPage.goto(reviewable.projectId, reviewable.buildId);
    await expect(buildPage.status()).toHaveText("approved");

    await buildPage.rejectAllButton().click();

    await expect(buildPage.rejectedButton()).toBeVisible();
    await expect(buildPage.status()).toHaveText("rejected");
    await expect(buildPage.snapshotCard(reviewable, "rejected")).toBeVisible();
  });
});
