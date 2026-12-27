import { randomBytes } from "node:crypto";

import { expect, test } from "./fixtures";
import { ingestPlaywright } from "./support/ingest";

test.describe("Playwright ingestion", () => {
  test("should ask for a review of only the test a branch adds, and play its video", async ({
    buildPage,
    page,
    recordReport,
    seedClient,
    snapshotReviewPage,
  }) => {
    const { projectId } = await seedClient.projects.add({
      projectName: `Playwright ${randomBytes(4).toString("hex")}`,
      projectDescription: "Playwright ingestion",
      gitMainBranch: "main",
    });
    const { key: apiKey } = await seedClient.apiKeys.create({ projectId, name: "e2e" });

    const main = await ingestPlaywright({
      apiKey,
      branch: "main",
      reportPath: await recordReport(["pays by card"]),
    });
    expect(main.exitCode, main.stderr).toBe(0);

    const branch = await ingestPlaywright({
      apiKey,
      branch: "add-invoices",
      reportPath: await recordReport(["pays by card", "pays by invoice"]),
    });
    expect(branch.exitCode).toBe(1);

    await page.goto(branch.stdout.match(/Build published: (\S+)/)![1]!);
    await expect(buildPage.snapshotCards()).toHaveCount(2);
    await expect(buildPage.snapshotCards().filter({ hasText: "passed" })).toContainText(
      "pays by card",
    );

    await buildPage.snapshotCards().filter({ hasText: "needs review" }).click();
    const video = snapshotReviewPage.video({
      targetTitle: "checkout",
      targetName: "pays by invoice",
    });
    await expect(video).toHaveJSProperty("error", null);
    await expect
      .poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState))
      .toBeGreaterThan(0);

    await snapshotReviewPage.approveButton().click();
    await expect(snapshotReviewPage.approvedButton()).toBeVisible();

    await buildPage.backButton().click();
    await expect(buildPage.status()).toHaveText("approved");
  });
});
