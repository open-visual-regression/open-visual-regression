import { newPage } from "../browser";
import { trackPageLogs } from "../page";
import { describe, expect, test } from "./fixtures";

describe("trackPageLogs", () => {
  test("reports logs and page errors once", async ({ browser, site }) => {
    const page = await newPage(await browser.newContext());
    const pageLogs = trackPageLogs(page);
    await page.goto(`${site.origin}/blank.html`);

    await page.evaluate(() => console.warn("careful"));
    const thrown = page.waitForEvent("pageerror");
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error("broken");
      }, 0);
    });
    await thrown;

    expect(pageLogs.take()).toEqual({
      logs: [
        { level: "warning", message: "careful" },
        { level: "error", message: "broken" },
      ],
      dropped: 0,
      hasPageError: true,
    });
    expect(pageLogs.take()).toEqual({ logs: [], dropped: 0, hasPageError: false });
  });

  test("keeps the first 1000 console messages and any later page error", async ({
    browser,
    site,
  }) => {
    const page = await newPage(await browser.newContext());
    const pageLogs = trackPageLogs(page);
    await page.goto(`${site.origin}/blank.html`);

    const thrown = page.waitForEvent("pageerror");
    await page.evaluate(() => {
      for (let i = 0; i < 1500; i++) {
        console.log(`message ${i}`);
      }
      setTimeout(() => {
        throw new Error("broken");
      }, 0);
    });
    await thrown;

    const { logs, dropped } = pageLogs.take();
    expect(logs).toHaveLength(1001);
    expect(logs.at(-1)).toEqual({ level: "error", message: "broken" });
    expect(dropped).toBe(500);
  });

  test("removes null characters and shortens long messages", async ({ browser, site }) => {
    const page = await newPage(await browser.newContext());
    const pageLogs = trackPageLogs(page);
    await page.goto(`${site.origin}/blank.html`);

    await page.evaluate(() => {
      console.log("a\0b");
      console.log("x".repeat(20_000));
    });

    expect(pageLogs.take().logs).toEqual([
      { level: "log", message: "ab" },
      { level: "log", message: "x".repeat(10_000) },
    ]);
  });
});
