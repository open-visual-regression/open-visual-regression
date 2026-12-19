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

  test("adds what's in an iframe, cross-origin too, inside the iframe's box", async ({
    browser,
    site,
    otherSite,
  }) => {
    const page = await newPage(await browser.newContext({ viewport: { width: 600, height: 400 } }));
    await page.goto(`${site.origin}/iframes.html?other=${encodeURIComponent(otherSite.origin)}`);
    await Promise.all(page.frames().map((frame) => frame.waitForLoadState()));

    const layout = await collectLayout(page, { fullPage: false });

    const within = (index: number, ancestor: number): boolean =>
      index === ancestor || (index >= 0 && within(layout.boxes[index]!.parent, ancestor));
    const inFrame = (title: string) => {
      const frame = layout.boxes.indexOf(boxLabelled(layout, title));
      const inner = layout.boxes.find(
        (box, index) => box.label === "inner" && within(index, frame),
      );
      return { frame: layout.boxes[frame]!, inner };
    };

    const same = inFrame("same origin");
    expect(same.frame).toMatchObject({ leaf: false, fill: "opaque", background: 0xfef3c7ff });
    expect(same.inner).toMatchObject({ x: 65, y: 55, width: 120, visible: [65, 55, 120, 30] });
    expect(same.inner!.paint).toBeGreaterThan(same.frame.paint);

    const other = inFrame("other origin");
    expect(other.frame.leaf).toBe(false);
    expect(other.inner).toMatchObject({ x: 310, y: 50, visible: [310, 50, 120, 30] });

    // Laid out below the iframe's viewport, so it doesn't show.
    const belowFold = layout.boxes.filter((box) => box.label === "below fold");
    expect(belowFold).toHaveLength(2);
    belowFold.forEach((box) => expect(box.visible).toBeNull());

    // A see-through iframe stays one box: its boxes wouldn't paint as recorded.
    expect(inFrame("faded")).toMatchObject({ frame: { leaf: true }, inner: undefined });

    const paints = layout.boxes.map((box) => box.paint).sort((a, b) => a - b);
    expect(paints).toEqual(layout.boxes.map((_, index) => index));
    layout.boxes.forEach((box, index) => expect(box.parent).toBeLessThan(index));
  });
});
