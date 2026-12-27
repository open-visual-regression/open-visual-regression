import { writeFile } from "node:fs/promises";

import type { Browser, TestInfo } from "@playwright/test";

export const recordPlaywrightReport = async (
  browser: Browser,
  testInfo: TestInfo,
  titles: string[],
) => {
  const context = await browser.newContext({ recordVideo: { dir: testInfo.outputPath("videos") } });
  const page = await context.newPage();
  await page.setContent("<h1>Order placed</h1>");
  const screenshotPath = testInfo.outputPath("test-finished-1.png");
  await page.screenshot({ path: screenshotPath });
  await context.close();
  const videoPath = await page.video()!.path();

  const reportPath = testInfo.outputPath("report.json");
  const attachments = [
    { name: "screenshot", contentType: "image/png", path: screenshotPath },
    { name: "video", contentType: "video/webm", path: videoPath },
  ];
  const specs = titles.map((title) => ({
    title,
    file: "checkout.spec.ts",
    tests: [
      {
        projectName: "chromium",
        status: "expected",
        results: [{ startTime: "2026-12-26T10:00:00.000Z", duration: 4200, attachments }],
      },
    ],
  }));
  await writeFile(
    reportPath,
    JSON.stringify({ suites: [{ title: "checkout.spec.ts", specs }], errors: [] }),
  );

  return reportPath;
};
