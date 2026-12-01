import type { RgbaImage } from "../image";
import { COLORS, type DiffSide } from "../renderDiff";
import type { Rect } from "../types";
import type { Mark } from "./elementDiff";

const FILL_ALPHA = 48;
const OUTLINE_ALPHA = 230;
const OUTLINE = 2;
const GAP = 1;

const covered = (covers: Rect[], x: number, y: number) =>
  covers.some(
    (cover) =>
      x >= cover.x && y >= cover.y && x < cover.x + cover.width && y < cover.y + cover.height,
  );

/**
 * Draws one side of an element diff as a transparent overlay: each marked
 * element is lightly tinted and outlined just outside its border, so what's
 * under it stays readable. A mark stays under whatever is painted over its
 * element.
 */
export const renderMarks = (
  marks: Mark[],
  { width, height }: RgbaImage,
  side: DiffSide,
): RgbaImage => {
  const data = new Uint8Array(width * height * 4);
  const [red, green, blue] = COLORS[side];
  marks.forEach(({ x, y, width: markWidth, height: markHeight, covers }) => {
    const paint = (left: number, top: number, right: number, bottom: number, alpha: number) => {
      for (let row = Math.max(top, 0); row < Math.min(bottom, height); row++) {
        for (let column = Math.max(left, 0); column < Math.min(right, width); column++) {
          const index = (row * width + column) * 4;
          if (data[index + 3]! < alpha && !covered(covers, column, row)) {
            data[index] = red;
            data[index + 1] = green;
            data[index + 2] = blue;
            data[index + 3] = alpha;
          }
        }
      }
    };
    paint(x, y, x + markWidth, y + markHeight, FILL_ALPHA);
    const left = x - GAP - OUTLINE;
    const top = y - GAP - OUTLINE;
    const right = x + markWidth + GAP + OUTLINE;
    const bottom = y + markHeight + GAP + OUTLINE;
    paint(left, top, right, top + OUTLINE, OUTLINE_ALPHA);
    paint(left, bottom - OUTLINE, right, bottom, OUTLINE_ALPHA);
    paint(left, top, left + OUTLINE, bottom, OUTLINE_ALPHA);
    paint(right - OUTLINE, top, right, bottom, OUTLINE_ALPHA);
  });
  return { width, height, data };
};
