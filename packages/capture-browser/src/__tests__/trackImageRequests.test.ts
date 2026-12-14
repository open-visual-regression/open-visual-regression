import { newPage } from "../browser";
import { trackImageRequests } from "../page";
import { describe, expect, test } from "./fixtures";

describe("trackImageRequests", () => {
  test("reports whether the page requested an image since it last asked", async ({
    browser,
    site,
  }) => {
    const page = await newPage(await browser.newContext());
    const imageRequests = trackImageRequests(page);

    await page.goto(`${site.origin}/blank.html`);
    await page.evaluate(() => fetch("/blank.html"));
    expect(imageRequests.take()).toBe(false);

    await page.evaluate(async () => {
      const image = new Image();
      image.src = "/pixel.png";
      await image.decode();
    });
    expect(imageRequests.take()).toBe(true);
    expect(imageRequests.take()).toBe(false);
  });
});
