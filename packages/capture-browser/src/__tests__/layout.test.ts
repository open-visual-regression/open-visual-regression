import type { Layout } from "@ovr/diff-analysis/layout";

import { newPage } from "../browser";
import { collectLayout } from "../layout";
import { describe, expect, test } from "./fixtures";

const boxLabelled = (layout: Layout, label: string) => {
  const found = layout.boxes.find((box) => box.label === label);
  if (!found) {
    throw new Error(`No box labelled ${label}`);
  }
  return found;
};

describe("collectLayout", () => {
  test("records boxes unclipped, with the part that shows, how they paint and in what order", async ({
    browser,
    site,
  }) => {
    const page = await newPage(await browser.newContext({ viewport: { width: 800, height: 600 } }));
    await page.goto(`${site.origin}/layout.html`);

    const layout = await collectLayout(page, { fullPage: true });

    expect(boxLabelled(layout, "clipped")).toMatchObject({ width: 300, visible: [0, 0, 100, 20] });
    expect(boxLabelled(layout, "escaping").visible).toEqual([200, 0, 30, 30]);
    expect(boxLabelled(layout, "dialog").paint).toBeGreaterThan(boxLabelled(layout, "under").paint);
    expect(boxLabelled(layout, "hidden parent")).toMatchObject({ visible: null, hidden: true });
    expect(boxLabelled(layout, "visible child").visible).not.toBeNull();
    expect(boxLabelled(layout, "visible child").hidden).toBe(false);
    expect(boxLabelled(layout, "backdrop")).toMatchObject({ fill: "translucent", inFlow: false });
    expect(boxLabelled(layout, "dialog")).toMatchObject({
      fill: "opaque",
      background: 0xffffffff,
      ink: 16,
    });
    expect(boxLabelled(layout, "half")).toMatchObject({
      x: 10.5,
      border: [2, 2, 2, 2],
      margin: [0, 0, 0, 10.5],
      fill: "none",
    });
    const text = boxLabelled(layout, "text");
    expect(
      layout.boxes.filter((box) => box.kind === "text" && layout.boxes[box.parent] === text),
    ).toHaveLength(1);
  });

  test("orders paint the way the browser stacks overlapping elements", async ({
    browser,
    site,
  }) => {
    const page = await newPage(await browser.newContext({ viewport: { width: 400, height: 400 } }));
    await page.goto(`${site.origin}/stacking.html`);

    const layout = await collectLayout(page, { fullPage: false });

    const topmostAt = (x: number, y: number) =>
      layout.boxes
        .filter(
          (box) =>
            box.fill !== "none" &&
            x >= box.x &&
            y >= box.y &&
            x < box.x + box.width &&
            y < box.y + box.height,
        )
        .reduce((top, box) => (box.paint > top.paint ? box : top)).label;
    const overlaps = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".scene")).map((scene) => {
        const [first, second] = Array.from(scene.querySelectorAll(".square")).map((square) =>
          square.getBoundingClientRect(),
        );
        const x = Math.max(first!.left, second!.left) + 5;
        const y = Math.max(first!.top, second!.top) + 5;
        return { x, y, label: document.elementFromPoint(x, y)?.getAttribute("aria-label") };
      }),
    );

    expect(overlaps.map(({ x, y }) => topmostAt(x, y))).toEqual(overlaps.map(({ label }) => label));
  });

  test("records what's in an iframe where it shows on the page", async ({ browser, site }) => {
    const page = await newPage(await browser.newContext({ viewport: { width: 600, height: 400 } }));
    await page.goto(`${site.origin}/iframes.html`);
    await page.locator("iframe").first().contentFrame().getByLabel("inner").waitFor();

    const layout = await collectLayout(page, { fullPage: false });

    const frame = boxLabelled(layout, "same origin");
    const inner = boxLabelled(layout, "inner");
    expect(frame).toMatchObject({ leaf: false, fill: "opaque", background: 0xfef3c7ff });
    expect(inner).toMatchObject({ x: 65, y: 55, visible: [65, 55, 120, 30] });
    expect(layout.boxes[inner.parent]?.parent).toBe(layout.boxes.indexOf(frame));
    expect(inner.paint).toBeGreaterThan(frame.paint);
    expect(boxLabelled(layout, "below fold").visible).toBeNull();
  });

  test("records what's in a cross-origin iframe", async ({ browser, site, otherSite }) => {
    const page = await newPage(await browser.newContext({ viewport: { width: 600, height: 400 } }));
    await page.goto(`${site.origin}/blank.html`);
    await page.setContent(
      `<body style="margin: 0"><iframe title="other origin" src="${otherSite.origin}/frame-inner.html" style="margin: 20px; border: 0"></iframe></body>`,
    );
    await page.frameLocator("iframe").getByLabel("inner").waitFor();

    const layout = await collectLayout(page, { fullPage: false });

    expect(boxLabelled(layout, "other origin").leaf).toBe(false);
    expect(boxLabelled(layout, "inner")).toMatchObject({
      x: 30,
      y: 30,
      visible: [30, 30, 120, 30],
    });
  });

  test("records a see-through iframe as one box", async ({ browser, site }) => {
    const page = await newPage(await browser.newContext({ viewport: { width: 600, height: 400 } }));
    await page.goto(`${site.origin}/iframes.html`);
    await page.locator("iframe").nth(1).contentFrame().getByLabel("inner").waitFor();

    const layout = await collectLayout(page, { fullPage: false });

    expect(boxLabelled(layout, "faded").leaf).toBe(true);
    expect(layout.boxes.filter((box) => box.label === "inner")).toHaveLength(1);
  });
});
