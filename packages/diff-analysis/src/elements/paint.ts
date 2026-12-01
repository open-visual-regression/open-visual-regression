import { PIXELMATCH_THRESHOLD, type RgbaImage } from "../image";
import type { Rect } from "../types";
import type { ElementNode, ElementTree } from "./tree";

const MAX_DELTA = 35215 * PIXELMATCH_THRESHOLD * PIXELMATCH_THRESHOLD;

const CELL = 32;

/** Visible boxes are rounded to whole pixels, so a point this close to one can still be in it. */
export const ROUNDING = 1;

const yiqDelta = (red: number, green: number, blue: number) => {
  const y = red * 0.29889531 + green * 0.58662247 + blue * 0.11448223;
  const i = red * 0.59597799 - green * 0.2741761 - blue * 0.32180189;
  const q = red * 0.21147017 - green * 0.52261711 + blue * 0.31114694;
  return 0.5053 * y * y + 0.299 * i * i + 0.1957 * q * q;
};

const close = (
  a: ArrayLike<number>,
  i: number,
  red: number,
  green: number,
  blue: number,
  alpha: number,
) => {
  const ownAlpha = a[i + 3]!;
  if (ownAlpha === 255 && alpha === 255) {
    return yiqDelta(a[i]! - red, a[i + 1]! - green, a[i + 2]! - blue) <= MAX_DELTA;
  }
  const offset = 255 * (ownAlpha - alpha);
  return (
    yiqDelta(
      (a[i]! * ownAlpha - red * alpha - offset) / 255,
      (a[i + 1]! * ownAlpha - green * alpha - offset) / 255,
      (a[i + 2]! * ownAlpha - blue * alpha - offset) / 255,
    ) <= MAX_DELTA
  );
};

/** Whether two pixels look the same by the color distance OVR's pass or fail uses. */
export const samePixel = (a: Uint8Array, i: number, b: Uint8Array, j: number) =>
  close(a, i, b[j]!, b[j + 1]!, b[j + 2]!, b[j + 3]!);

/** Whether two colors given as 0xRRGGBBAA look the same. */
export const sameColors = (a: number, b: number) =>
  close(
    [(a >>> 24) & 0xff, (a >>> 16) & 0xff, (a >>> 8) & 0xff, a & 0xff],
    0,
    (b >>> 24) & 0xff,
    (b >>> 16) & 0xff,
    (b >>> 8) & 0xff,
    b & 0xff,
  );

/** Whether a pixel looks like a color given as 0xRRGGBBAA. */
export const sameAsColor = (a: Uint8Array, i: number, color: number) =>
  close(a, i, (color >>> 24) & 0xff, (color >>> 16) & 0xff, (color >>> 8) & 0xff, color & 0xff);

/** Boxes in fixed-size cells of an image, each cell's boxes in a set order. */
export type Grid = { across: number; down: number; cells: number[][] };

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

/** Indexes the boxes that show, each in every cell it reaches within `reach` pixels of it, in `order`. */
export const buildGrid = (
  tree: ElementTree,
  { width, height }: RgbaImage,
  reachOf: (node: ElementNode) => number,
  order: (a: ElementNode, b: ElementNode) => number,
): Grid => {
  const across = Math.max(1, Math.ceil(width / CELL));
  const down = Math.max(1, Math.ceil(height / CELL));
  const cells = Array.from({ length: across * down }, (): number[] => []);
  tree.nodes
    .filter((node) => node.visible)
    .sort(order)
    .forEach((node) => {
      const { x, y, width: boxWidth, height: boxHeight } = node.visible!;
      const reach = reachOf(node);
      const left = clamp(Math.floor((x - reach) / CELL), across - 1);
      const right = clamp(Math.floor((x + boxWidth - 1 + reach) / CELL), across - 1);
      const top = clamp(Math.floor((y - reach) / CELL), down - 1);
      const bottom = clamp(Math.floor((y + boxHeight - 1 + reach) / CELL), down - 1);
      for (let row = top; row <= bottom; row++) {
        for (let column = left; column <= right; column++) {
          cells[row * across + column]!.push(node.index);
        }
      }
    });
  return { across, down, cells };
};

export const cellAt = ({ across, down, cells }: Grid, x: number, y: number) =>
  cells[clamp(Math.floor(y / CELL), down - 1) * across + clamp(Math.floor(x / CELL), across - 1)]!;

/** Every box in the cells a rect touches, once each. */
export const cellsIn = ({ across, down, cells }: Grid, { x, y, width, height }: Rect) => {
  const columns = [
    clamp(Math.floor(x / CELL), across - 1),
    clamp(Math.floor((x + width - 1) / CELL), across - 1),
  ];
  const rows = [
    clamp(Math.floor(y / CELL), down - 1),
    clamp(Math.floor((y + height - 1) / CELL), down - 1),
  ];
  const found = new Set<number>();
  for (let row = rows[0]!; row <= rows[1]!; row++) {
    for (let column = columns[0]!; column <= columns[1]!; column++) {
      cells[row * across + column]!.forEach((index) => found.add(index));
    }
  }
  return [...found];
};

export const inside = (rect: Rect, x: number, y: number, reach = 0) =>
  x >= rect.x - reach &&
  y >= rect.y - reach &&
  x < rect.x + rect.width + reach &&
  y < rect.y + rect.height + reach;

const inBorder = (
  { border: [top, right, bottom, left], x, y, width, height }: ElementNode,
  px: number,
  py: number,
) =>
  (top > 0 && py + 0.5 < y + top) ||
  (bottom > 0 && py + 0.5 >= y + height - bottom) ||
  (left > 0 && px + 0.5 < x + left) ||
  (right > 0 && px + 0.5 >= x + width - right);

/** How a box paints a pixel: 0 not at all, 1 so what's behind shows through, 2 over what's behind. */
export const paintsAt = (node: ElementNode, x: number, y: number): 0 | 1 | 2 => {
  if (!node.visible || !inside(node.visible, x, y)) {
    return 0;
  }
  if (node.kind === "text" || node.leaf || node.fill === "opaque" || inBorder(node, x, y)) {
    return 2;
  }
  return node.fill === "translucent" ? 1 : 0;
};

/** One image of a diff, with its boxes and how they pair with the other image's. */
export type Side = {
  image: RgbaImage;
  tree: ElementTree;
  /** The matching box on the other side, -1 for none. */
  counterpart: Int32Array;
  /** Boxes in each cell, topmost first. */
  painters: Grid;
  /** Boxes in each cell or whose shadow or outline reaches it, deepest first. */
  movers: Grid;
  /** Set for see-through boxes that are unchanged, so a change under one is the change of what's under it. */
  seeThrough: Uint8Array;
};

/** The box that shows at a pixel, looking through unchanged see-through boxes, or -1 for none. */
export const ownerAt = (side: Side, x: number, y: number) =>
  cellAt(side.painters, x, y).find((index) => {
    const paint = paintsAt(side.tree.nodes[index]!, x, y);
    return paint === 2 || (paint === 1 && !side.seeThrough[index]);
  }) ?? -1;

export const CANVAS = -1;
export const NO_BACKGROUND = -2;

/** What fills a pixel beneath any text or image on it. */
export type Backdrop = {
  /** The box with the plain opaque background, CANVAS when none, or NO_BACKGROUND when a border, a background image or a changed see-through box paints it. */
  owner: number;
  /** Unchanged see-through boxes painted over that background, topmost first. */
  layers: number[];
};

/** What fills a pixel beneath any text or image on it. */
export const backgroundAt = (side: Side, x: number, y: number): Backdrop => {
  const layers: number[] = [];
  const found = cellAt(side.painters, x, y).find((index) => {
    const node = side.tree.nodes[index]!;
    const fills =
      node.visible !== null &&
      inside(node.visible, x, y) &&
      node.kind !== "text" &&
      !node.leaf &&
      (node.fill !== "none" || inBorder(node, x, y));
    if (fills && node.fill === "translucent" && side.seeThrough[index] && !inBorder(node, x, y)) {
      layers.push(index);
      return false;
    }
    return fills;
  });
  if (found === undefined) {
    return { owner: CANVAS, layers };
  }
  const node = side.tree.nodes[found]!;
  return {
    owner:
      node.fill === "opaque" && node.background >= 0 && !inBorder(node, x, y)
        ? found
        : NO_BACKGROUND,
    layers,
  };
};

/** A color given as 0xRRGGBBAA painted over another, as 0xRRGGBBAA. */
export const paintOver = (top: number, below: number) => {
  const alpha = (top & 0xff) / 255;
  const channel = (shift: number) =>
    Math.round(((top >>> shift) & 0xff) * alpha + ((below >>> shift) & 0xff) * (1 - alpha));
  return ((channel(24) << 24) | (channel(16) << 16) | (channel(8) << 8) | (below & 0xff)) >>> 0;
};
