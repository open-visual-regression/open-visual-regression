import { PNG } from "pngjs";

import type { Mark } from "@ovr/diff-analysis/elements/elementDiff";
import { renderMarks } from "@ovr/diff-analysis/elements/render";
import type { RgbaImage } from "@ovr/diff-analysis/image";
import type { Rect } from "@ovr/diff-analysis/types";

const GAP = 12;
const TRUTH: [number, number, number] = [40, 110, 255];

export const decodePng = (bytes: Buffer): RgbaImage => {
  const png = PNG.sync.read(bytes);
  return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
};

const overlay = (image: RgbaImage, marks: Mark[], side: "baseline" | "current", truth: Rect[]) => {
  const tint = renderMarks(marks, image, side);
  const data = Uint8Array.from(image.data);
  for (let pixel = 0; pixel < image.width * image.height; pixel++) {
    const alpha = tint.data[pixel * 4 + 3]! / 255;
    for (let channel = 0; channel < 3; channel++) {
      data[pixel * 4 + channel] = Math.round(
        data[pixel * 4 + channel]! * (1 - alpha) + tint.data[pixel * 4 + channel]! * alpha,
      );
    }
  }
  truth.forEach(({ x, y, width, height }) => {
    const dot = (column: number, row: number) => {
      if (
        column >= 0 &&
        row >= 0 &&
        column < image.width &&
        row < image.height &&
        (column + row) % 4 < 2
      ) {
        data.set([...TRUTH, 255], (row * image.width + column) * 4);
      }
    };
    for (let column = x; column < x + width; column++) {
      dot(column, y);
      dot(column, y + height - 1);
    }
    for (let row = y; row < y + height; row++) {
      dot(x, row);
      dot(x + width - 1, row);
    }
  });
  return { ...image, data };
};

type MarkPair = { baseline: Mark[]; current: Mark[] };

type RectPair = { baseline: Rect[]; current: Rect[] };

/**
 * The baseline and current images side by side, each with its marks drawn as
 * OVR draws them and the ground truth dotted in blue.
 */
export const composePair = (
  baseline: RgbaImage,
  current: RgbaImage,
  marks: MarkPair,
  truth: RectPair,
): Buffer => {
  const left = overlay(baseline, marks.baseline, "baseline", truth.baseline);
  const right = overlay(current, marks.current, "current", truth.current);
  const png = new PNG({
    width: left.width + GAP + right.width,
    height: Math.max(left.height, right.height),
  });
  png.data.fill(200);
  [
    [left, 0],
    [right, left.width + GAP],
  ].forEach(([image, offset]) => {
    const { width, height, data } = image as RgbaImage;
    for (let row = 0; row < height; row++) {
      Buffer.from(data.buffer, data.byteOffset + row * width * 4, width * 4).copy(
        png.data,
        (row * png.width + (offset as number)) * 4,
      );
    }
  });
  return PNG.sync.write(png);
};
