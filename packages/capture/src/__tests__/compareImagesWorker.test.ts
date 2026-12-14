import { PNG } from "pngjs";
import { describe, expect, it, vi } from "vitest";

import { elementDiff } from "@ovr/diff-analysis/elements/elementDiff";
import {
  encodeLayout,
  LAYOUT_VERSION,
  type Layout,
  type LayoutBox,
} from "@ovr/diff-analysis/layout";

import compareImages from "../lib/compareImagesWorker";

vi.mock("@ovr/diff-analysis/elements/elementDiff", async (importOriginal) => {
  const original = await importOriginal<typeof import("@ovr/diff-analysis/elements/elementDiff")>();
  return { ...original, elementDiff: vi.fn<typeof original.elementDiff>(original.elementDiff) };
});

type Box = { x: number; y: number; width: number; height: number; color: number };

const WIDTH = 120;
const PAGE: Box[] = [
  { x: 10, y: 10, width: 60, height: 8, color: 0x202020ff },
  { x: 10, y: 30, width: 90, height: 20, color: 0x2563ebff },
  { x: 10, y: 60, width: 40, height: 8, color: 0x202020ff },
];

/** Draws the boxes, `scale` image pixels to each CSS pixel. */
const drawPng = (height: number, boxes: Box[], colorType: 2 | 6 = 6, scale = 1): Uint8Array => {
  const imageWidth = WIDTH * scale;
  const png = new PNG({
    width: imageWidth,
    height: height * scale,
    colorType,
    inputHasAlpha: true,
  });
  png.data.fill(255);
  for (const { x, y, width, height: boxHeight, color } of boxes) {
    for (let row = y * scale; row < (y + boxHeight) * scale; row++) {
      for (let column = x * scale; column < (x + width) * scale; column++) {
        png.data.writeUInt32BE(color, (row * imageWidth + column) * 4);
      }
    }
  }
  return PNG.sync.write(png);
};

const shiftedDown = (boxes: Box[], by: number) => boxes.map((box) => ({ ...box, y: box.y + by }));

const pixelAt = (image: Uint8Array | null, x: number, y: number) => {
  const png = PNG.sync.read(Buffer.from(image ?? []));
  return Array.from(png.data.subarray((y * png.width + x) * 4, (y * png.width + x + 1) * 4));
};

const alphaAt = (image: Uint8Array | null, x: number, y: number) => pixelAt(image, x, y)[3];

const sizeOf = (image: Uint8Array | null) => {
  const { width, height } = PNG.sync.read(Buffer.from(image ?? []));
  return { width, height };
};

const layoutOf = (height: number, boxes: Box[]): Uint8Array => {
  const box = (
    { x, y, width, height: boxHeight }: Omit<Box, "color">,
    extra: Partial<LayoutBox>,
  ): LayoutBox => ({
    x,
    y,
    width,
    height: boxHeight,
    visible: [x, y, width, boxHeight],
    hidden: false,
    parent: 0,
    kind: "element",
    tag: "div",
    role: "",
    label: "",
    text: 0,
    authored: 0,
    paint: 0,
    fill: "opaque",
    background: 0xffffffff,
    border: [0, 0, 0, 0],
    ink: 0,
    margin: [0, 0, 0, 0],
    inFlow: true,
    leaf: false,
    ...extra,
  });
  const layout: Layout = {
    version: LAYOUT_VERSION,
    width: WIDTH,
    height,
    canvas: 0xffffffff,
    truncated: false,
    boxes: [
      box({ x: 0, y: 0, width: WIDTH, height }, { parent: -1, tag: "body" }),
      ...boxes.map(({ color, ...rest }, index) =>
        box(rest, { paint: index + 1, background: color, label: `box ${index}` }),
      ),
    ],
  };
  return encodeLayout(layout);
};

describe("compareImages", async () => {
  it("should report no difference and no diff image for identical screenshots", async () => {
    const image = drawPng(80, PAGE);

    const result = await compareImages({
      capture: image,
      baseline: image,
      withDiffImage: true,
      diffHighlight: "smart",
    });

    expect(result).toEqual({
      pixelDiffCount: 0,
      diffPercent: 0,
      diffImage: null,
      baselineDiffImage: null,
    });
  });

  it("should outline the element that changed on both images when both have layouts", async () => {
    const changed = PAGE.map((box, index) => (index === 1 ? { ...box, color: 0xdc2626ff } : box));

    const result = await compareImages({
      capture: drawPng(80, changed),
      baseline: drawPng(80, PAGE),
      captureLayout: layoutOf(80, changed),
      baselineLayout: layoutOf(80, PAGE),
      withDiffImage: true,
      diffHighlight: "smart",
    });

    expect(result.pixelDiffCount).toBe(90 * 20);
    expect(alphaAt(result.diffImage, 8, 40)).toBeGreaterThan(200);
    expect(alphaAt(result.baselineDiffImage, 8, 40)).toBeGreaterThan(200);
    expect(alphaAt(result.diffImage, 8, 14)).toBe(0);
  });

  it("should tint what changed from the screenshots alone, and say why, when outlining elements fails", async () => {
    vi.mocked(elementDiff).mockImplementationOnce(() => {
      throw new Error("no room left");
    });
    const changed = PAGE.map((box, index) => (index === 1 ? { ...box, color: 0xdc2626ff } : box));

    const result = await compareImages({
      capture: drawPng(80, changed),
      baseline: drawPng(80, PAGE),
      captureLayout: layoutOf(80, changed),
      baselineLayout: layoutOf(80, PAGE),
      withDiffImage: true,
      diffHighlight: "smart",
    });

    expect(result.elementDiffError).toBe("no room left");
    expect(result.pixelDiffCount).toBe(90 * 20);
    expect(alphaAt(result.diffImage, 50, 40)).toBeGreaterThan(0);
  });

  it("should paint every changed pixel on both images with the exact highlight", async () => {
    const baseline = drawPng(80, PAGE);
    const capture = drawPng(100, [
      { x: 0, y: 0, width: WIDTH, height: 16, color: 0xdc2626ff },
      ...shiftedDown(PAGE, 20),
    ]);

    const result = await compareImages({
      capture,
      baseline,
      withDiffImage: true,
      diffHighlight: "exact",
    });

    expect(pixelAt(result.diffImage, 60, 8)).toEqual([30, 200, 90, 255]);
    expect(alphaAt(result.diffImage, 50, 55)).toBe(255);
    expect(pixelAt(result.baselineDiffImage, 60, 8)).toEqual([255, 40, 40, 255]);
  });

  it("should tint only the inserted banner, on the new image, not the content it pushed down", async () => {
    const baseline = drawPng(80, PAGE);
    const capture = drawPng(100, [
      { x: 0, y: 0, width: WIDTH, height: 16, color: 0xdc2626ff },
      ...shiftedDown(PAGE, 20),
    ]);

    const result = await compareImages({
      capture,
      baseline,
      withDiffImage: true,
      diffHighlight: "smart",
    });

    expect(result.pixelDiffCount).toBeGreaterThan(0);
    expect(pixelAt(result.diffImage, 60, 8)).toEqual([30, 200, 90, 80]);
    expect(alphaAt(result.diffImage, 50, 55)).toBe(0);
    expect(alphaAt(result.baselineDiffImage, 50, 35)).toBe(0);
  });

  it("should tint removed content red on the baseline, not the content that moved up", async () => {
    const baseline = drawPng(
      100,
      shiftedDown(PAGE, 20).concat({ x: 0, y: 0, width: WIDTH, height: 16, color: 0xdc2626ff }),
    );
    const capture = drawPng(80, PAGE);

    const result = await compareImages({
      capture,
      baseline,
      withDiffImage: true,
      diffHighlight: "smart",
    });

    expect(pixelAt(result.baselineDiffImage, 60, 8)).toEqual([255, 40, 40, 80]);
    expect(alphaAt(result.baselineDiffImage, 50, 55)).toBe(0);
    expect(alphaAt(result.diffImage, 50, 35)).toBe(0);
  });

  const changedInPlace: Box[] = [
    ...PAGE,
    { x: 10, y: 60, width: 40, height: 8, color: 0xdc2626ff },
  ];
  const moved = shiftedDown(PAGE, 20);
  it.each([
    ["a change in place", drawPng(80, changedInPlace), null, null],
    ["content that moved", drawPng(100, moved), null, null],
    [
      "a change in place, outlined by element",
      drawPng(80, changedInPlace),
      layoutOf(80, changedInPlace),
      layoutOf(80, PAGE),
    ],
    [
      "content that moved, outlined by element",
      drawPng(100, moved),
      layoutOf(100, moved),
      layoutOf(80, PAGE),
    ],
  ])(
    "should count %s the same with or without a diff image",
    async (_, capture, captureLayout, baselineLayout) => {
      const baseline = drawPng(80, PAGE);

      const withImage = await compareImages({
        capture,
        baseline,
        captureLayout,
        baselineLayout,
        withDiffImage: true,
        diffHighlight: "smart",
      });
      const withoutImage = await compareImages({
        capture,
        baseline,
        withDiffImage: false,
        diffHighlight: "smart",
      });

      expect(withImage.pixelDiffCount).toBeGreaterThan(0);
      expect(withImage.pixelDiffCount).toBe(withoutImage.pixelDiffCount);
    },
  );

  it("should compare screenshots saved without an alpha channel", async () => {
    const baseline = drawPng(80, PAGE, 2);
    const capture = drawPng(80, PAGE, 6);

    const result = await compareImages({
      capture,
      baseline,
      withDiffImage: true,
      diffHighlight: "smart",
    });

    expect(result.pixelDiffCount).toBe(0);
  });

  it("should count the extra area of a taller screenshot as changed", async () => {
    const baseline = drawPng(80, PAGE);
    const capture = drawPng(100, PAGE);

    const result = await compareImages({
      capture,
      baseline,
      withDiffImage: true,
      diffHighlight: "smart",
    });

    expect(result.pixelDiffCount).toBe(WIDTH * 20);
  });

  it("should leave out the diff image when it isn't asked for", async () => {
    const baseline = drawPng(80, PAGE);
    const capture = drawPng(80, shiftedDown(PAGE, 5));

    const result = await compareImages({
      capture,
      baseline,
      withDiffImage: false,
      diffHighlight: "smart",
    });

    expect(result.diffImage).toBeNull();
  });

  describe("with screenshots taken at different scales", () => {
    it("should find no difference when only the scale changed", async () => {
      const result = await compareImages({
        capture: drawPng(80, PAGE, 6, 2),
        baseline: drawPng(80, PAGE),
        captureLayout: layoutOf(80, PAGE),
        baselineLayout: layoutOf(80, PAGE),
        captureScale: 2,
        baselineScale: 1,
        withDiffImage: true,
        diffHighlight: "smart",
      });

      expect(result).toEqual({
        pixelDiffCount: 0,
        diffPercent: 0,
        diffImage: null,
        baselineDiffImage: null,
      });
    });

    it("should outline the element that changed, with each overlay the size of its own image", async () => {
      const changed = PAGE.map((box, index) => (index === 1 ? { ...box, color: 0xdc2626ff } : box));

      const result = await compareImages({
        capture: drawPng(80, changed, 6, 2),
        baseline: drawPng(80, PAGE),
        captureLayout: layoutOf(80, changed),
        baselineLayout: layoutOf(80, PAGE),
        captureScale: 2,
        baselineScale: 1,
        withDiffImage: true,
        diffHighlight: "smart",
      });

      expect(result.elementDiffError).toBeUndefined();
      expect(sizeOf(result.diffImage)).toEqual({ width: WIDTH * 2, height: 160 });
      expect(sizeOf(result.baselineDiffImage)).toEqual({ width: WIDTH, height: 80 });
      expect(alphaAt(result.diffImage, 16, 80)).toBeGreaterThan(200);
      expect(alphaAt(result.baselineDiffImage, 8, 40)).toBeGreaterThan(200);
      expect(alphaAt(result.diffImage, 16, 28)).toBe(0);
    });

    it("should tint what changed from the screenshots alone, at each image's size", async () => {
      const changed = PAGE.map((box, index) => (index === 1 ? { ...box, color: 0xdc2626ff } : box));

      const result = await compareImages({
        capture: drawPng(80, changed, 6, 2),
        baseline: drawPng(80, PAGE),
        captureScale: 2,
        baselineScale: 1,
        withDiffImage: true,
        diffHighlight: "exact",
      });

      expect(sizeOf(result.diffImage)).toEqual({ width: WIDTH * 2, height: 160 });
      expect(alphaAt(result.diffImage, 100, 80)).toBe(255);
      expect(alphaAt(result.diffImage, 100, 140)).toBe(0);
      expect(alphaAt(result.baselineDiffImage, 50, 40)).toBe(255);
    });
  });
});
