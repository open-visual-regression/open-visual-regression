import { newPage } from "../browser";
import { CHROMIUM_COLLECT_GARBAGE_ARG, forgetEarlierImages } from "../page";
import { describe, expect, test } from "./fixtures";

describe("forgetEarlierImages", () => {
  test.override({ launchOptions: { args: [CHROMIUM_COLLECT_GARBAGE_ARG] } });

  test("lets the next document pick the srcset candidate that fits, whatever an earlier one loaded", async ({
    browser,
    site,
  }) => {
    const page = await newPage(
      await browser.newContext({ viewport: { width: 1600, height: 800 } }),
    );
    await page.goto(`${site.origin}/srcset.html`);
    expect(await page.evaluate("showImage()")).toMatch(/\?large$/);

    await page.setViewportSize({ width: 400, height: 800 });
    await page.goto(`${site.origin}/srcset.html`);
    await forgetEarlierImages(page);

    expect(await page.evaluate("showImage()")).toMatch(/\?small$/);
  });
});
