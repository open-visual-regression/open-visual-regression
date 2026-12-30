import { setTimeout as sleep } from "node:timers/promises";

import type { Browser } from "playwright";

import { newPage } from "../browser";
import { takeScreenshot, takeStableScreenshot } from "../page";
import { trackNetworkActivity } from "../settle";
import { describe, expect, test } from "./fixtures";

const SLOW_RESPONSE_MS = 400;

const openPage = async (browser: Browser, url: string) => {
  const page = await newPage(await browser.newContext({ deviceScaleFactor: 1 }));
  const activity = trackNetworkActivity(page);
  await page.goto(url);
  return { page, activity };
};

describe("takeStableScreenshot", () => {
  test("waits for a canvas animation to finish", async ({ browser, site }) => {
    const { page, activity } = await openPage(
      browser,
      `${site.origin}/canvas-animation.html?duration=600`,
    );

    const { image, stable } = await takeStableScreenshot(page, activity, false, "auto");

    expect(stable).toBe(true);
    await page.waitForTimeout(300);
    expect(image.equals(await takeScreenshot(page, false))).toBe(true);
  });

  test("gives up on a canvas that never stops changing", async ({ browser, site }) => {
    const { page, activity } = await openPage(
      browser,
      `${site.origin}/canvas-animation.html?duration=endless`,
    );

    await expect(takeStableScreenshot(page, activity, false, "auto")).resolves.toMatchObject({
      stable: false,
    });
  });

  test("checks content that changes inside a shadow root", async ({ browser, site }) => {
    const { page, activity } = await openPage(
      browser,
      `${site.origin}/shadow-ticker.html?mode=open`,
    );

    await expect(takeStableScreenshot(page, activity, false, "auto")).resolves.toMatchObject({
      stable: false,
    });
  });

  test('checks every page with "always", even content "auto" can\'t find', async ({
    browser,
    site,
  }) => {
    const { page, activity } = await openPage(
      browser,
      `${site.origin}/shadow-ticker.html?mode=closed`,
    );

    await expect(takeStableScreenshot(page, activity, false, "always")).resolves.toMatchObject({
      stable: false,
    });
  });

  test('takes a single screenshot with "off"', async ({ browser, site }) => {
    const { page, activity } = await openPage(
      browser,
      `${site.origin}/canvas-animation.html?duration=endless`,
    );

    await expect(takeStableScreenshot(page, activity, false, "off")).resolves.toMatchObject({
      stable: true,
    });
  });

  test("waits for a background image that finishing an animation starts loading", async ({
    browser,
    site,
  }) => {
    const { page, activity } = await openPage(browser, `${site.origin}/animated-background.html`);
    await page.route("**/pixel.png", async (route) => {
      await sleep(SLOW_RESPONSE_MS);
      await route.continue();
    });

    const { image } = await takeStableScreenshot(page, activity, false, "auto");

    await page.waitForLoadState("networkidle");
    expect(image.equals(await takeScreenshot(page, false))).toBe(true);
  });

  test("doesn't wait for a data request that finishing an animation starts", async ({
    browser,
    site,
  }) => {
    const { page, activity } = await openPage(browser, `${site.origin}/animation-end-request.html`);
    await page.route("**/dismissed", async (route) => {
      await sleep(SLOW_RESPONSE_MS);
      await route.fulfill();
    });

    const { image } = await takeStableScreenshot(page, activity, false, "auto");

    await page.locator("#toast").waitFor({ state: "detached" });
    expect(image.equals(await takeScreenshot(page, false))).toBe(false);
  });
});
