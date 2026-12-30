import { webkit } from "playwright";
import { PNG } from "pngjs";

import { launchBrowser, newPage } from "../browser";
import { takeScreenshot } from "../page";
import { BROWSER_TYPES } from "./browserServers";
import { describe, expect, test } from "./fixtures";

const installed = BROWSER_TYPES.some(
  (browser) => browser.browserType === webkit && browser.installed,
);

const colorAt = (image: Buffer, x: number, y: number): number[] => {
  const { data, width } = PNG.sync.read(image);
  const start = (y * width + x) * 4;
  return [...data.subarray(start, start + 4)];
};

describe("launchBrowser (webkit)", () => {
  test.skipIf(!installed)(
    "draws a large background image in a screenshot taken right after it loads",
    // The image is sometimes decoded in time even when WebKit decodes in the background.
    { repeats: 4 },
    async ({ site, onTestFinished }) => {
      const { browser, close } = await launchBrowser(webkit);
      onTestFinished(async () => {
        await close();
      });
      const page = await newPage(await browser.newContext({ deviceScaleFactor: 1 }));
      await page.goto(`${site.origin}/large-background.html`);

      const image = await takeScreenshot(page, true);

      expect(colorAt(image, 200, 200)).toEqual([0, 0, 255, 255]);
    },
  );
});
