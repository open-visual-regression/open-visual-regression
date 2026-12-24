import { readFile } from "node:fs/promises";
import { join } from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import type { RgbaImage } from "@ovr/diff-analysis/image";
import { diffPixels } from "@ovr/diff-analysis/inPlace";

import { atCommonScale } from "../lib/commonScale";
import { rawPipeline, rawRgba } from "../lib/rawImage";

// Crops of a sidebar's project list in Chromium: the baseline at 1x, and
// captures at 2x with nothing changed, one project renamed, and one added.
const fixture = async (name: string) =>
  rawRgba(sharp(await readFile(join(import.meta.dirname, "fixtures/scales", name))));

type ImagePair = { baseline: RgbaImage; capture: RgbaImage };

/** The bounds of the pixels that differ, or null when none do. */
const changedBounds = ({ baseline, capture }: ImagePair) => {
  const { mask, width, height } = diffPixels(baseline, capture);
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x]) {
        [left, top] = [Math.min(left, x), Math.min(top, y)];
        [right, bottom] = [Math.max(right, x), Math.max(bottom, y)];
      }
    }
  }
  return right < 0 ? null : { left, top, right, bottom };
};

describe("atCommonScale", () => {
  it("returns screenshots at the same scale as they are", async () => {
    const baseline = await fixture("baseline-1x.png");
    const capture = await fixture("unchanged-2x.png");

    const result = await atCommonScale(baseline, capture, 2, 2);

    expect(result.baseline).toBe(baseline);
    expect(result.capture).toBe(capture);
  });

  it("scales the sharper screenshot down to the other's size", async () => {
    const baseline = await fixture("baseline-1x.png");
    const capture = await fixture("added-2x.png");

    const result = await atCommonScale(baseline, capture, 1, 2);

    expect(result.baseline).toMatchObject({ width: 270, height: 201 });
    expect(result.capture).toMatchObject({ width: 270, height: 229 });
  });

  it("finds no change when only the scale changed", async () => {
    const baseline = await fixture("baseline-1x.png");
    const capture = await fixture("unchanged-2x.png");
    const downscaled = await rawRgba(
      rawPipeline(capture).resize(baseline.width, baseline.height, { kernel: "lanczos3" }),
    );

    // Scaled down alone, the text differs from the baseline's.
    expect(diffPixels(baseline, downscaled).count).toBeGreaterThan(100);
    expect(changedBounds(await atCommonScale(baseline, capture, 1, 2))).toBeNull();
  });

  it("keeps a renamed word", async () => {
    const baseline = await fixture("baseline-1x.png");
    const capture = await fixture("renamed-2x.png");

    const bounds = changedBounds(await atCommonScale(baseline, capture, 1, 2));

    // "Site" became "Hub" at the end of the second project's name.
    expect(bounds).not.toBeNull();
    expect(bounds!.left).toBeGreaterThanOrEqual(150);
    expect(bounds!.right).toBeLessThanOrEqual(185);
    expect(bounds!.top).toBeGreaterThanOrEqual(95);
    expect(bounds!.bottom).toBeLessThanOrEqual(110);
  });

  it("keeps an added row", async () => {
    const baseline = await fixture("baseline-1x.png");
    const capture = await fixture("added-2x.png");

    const bounds = changedBounds(await atCommonScale(baseline, capture, 1, 2));

    // The new project's row starts below the third project, at y 150.
    expect(bounds).not.toBeNull();
    expect(bounds!.top).toBeLessThanOrEqual(160);
    expect(bounds!.bottom).toBeGreaterThanOrEqual(170);
  });
});
