import type { RgbaImage } from "../image";
import type { DiffMask } from "../types";
import {
  backgroundAt,
  CANVAS,
  cellAt,
  inside,
  NO_BACKGROUND,
  ownerAt,
  paintOver,
  paintsAt,
  ROUNDING,
  sameAsColor,
  sameColors,
  samePixel,
  type Side,
} from "./paint";
import { isWithin, type ElementNode } from "./tree";

/**
 * Where a point inside a box sits in its counterpart: it moves with the box,
 * and in a box that changed size, with the nearest edge, so a border or fill
 * that only stretched lines up again.
 */
const mapAlong = (
  position: number,
  start: number,
  size: number,
  otherStart: number,
  otherSize: number,
) =>
  position - start < size / 2
    ? position - start + otherStart
    : position - (start + size) + otherStart + otherSize;

const mapPoint = (from: ElementNode, to: ElementNode, x: number, y: number) => ({
  x: mapAlong(x + 0.5, from.x, from.width, to.x, to.width) - 0.5,
  y: mapAlong(y + 0.5, from.y, from.height, to.y, to.height) - 0.5,
});

const SUBPIXEL = 0.02;

/** The color between the four pixels around a point, weighted by how near each is, as 0xRRGGBBAA. */
const sampleBetween = (image: RgbaImage, x: number, y: number) => {
  const left = Math.min(Math.max(Math.floor(x), 0), image.width - 1);
  const top = Math.min(Math.max(Math.floor(y), 0), image.height - 1);
  const right = Math.min(left + 1, image.width - 1);
  const bottom = Math.min(top + 1, image.height - 1);
  const across = Math.min(Math.max(x - left, 0), 1);
  const down = Math.min(Math.max(y - top, 0), 1);
  const channel = (offset: number) => {
    const at = (column: number, row: number) =>
      image.data[(row * image.width + column) * 4 + offset]!;
    const upper = at(left, top) * (1 - across) + at(right, top) * across;
    const lower = at(left, bottom) * (1 - across) + at(right, bottom) * across;
    return Math.round(upper * (1 - down) + lower * down);
  };
  return ((channel(0) << 24) | (channel(1) << 16) | (channel(2) << 8) | channel(3)) >>> 0;
};

/**
 * The pixel's color pulled into the range each channel takes in the four
 * pixels around a point, as 0xRRGGBBAA: drawn again a part of a pixel away, an
 * edge takes a color between those it had.
 */
const withinRange = (from: RgbaImage, pixel: number, image: RgbaImage, x: number, y: number) => {
  const left = Math.min(Math.max(Math.floor(x), 0), image.width - 1);
  const top = Math.min(Math.max(Math.floor(y), 0), image.height - 1);
  const corners = [
    [left, top],
    [Math.min(left + 1, image.width - 1), top],
    [left, Math.min(top + 1, image.height - 1)],
    [Math.min(left + 1, image.width - 1), Math.min(top + 1, image.height - 1)],
  ].map(([column, row]) => (row! * image.width + column!) * 4);
  const channel = (offset: number) => {
    const values = corners.map((corner) => image.data[corner + offset]!);
    return Math.min(
      Math.max(from.data[pixel * 4 + offset]!, Math.min(...values)),
      Math.max(...values),
    );
  };
  return ((channel(0) << 24) | (channel(1) << 16) | (channel(2) << 8) | channel(3)) >>> 0;
};

const pack = (red: number, green: number, blue: number, alpha: number) =>
  ((Math.round(red) << 24) |
    (Math.round(green) << 16) |
    (Math.round(blue) << 8) |
    Math.round(alpha)) >>>
  0;

/** The average color of the three by three pixels around a pixel, per channel. */
const averageAround = (image: RgbaImage, x: number, y: number) => {
  const sums = [0, 0, 0, 0];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const column = Math.min(Math.max(x + dx, 0), image.width - 1);
      const row = Math.min(Math.max(y + dy, 0), image.height - 1);
      const index = (row * image.width + column) * 4;
      sums.forEach((_, channel) => {
        sums[channel]! += image.data[index + channel]!;
      });
    }
  }
  return sums.map((sum) => sum / 9);
};

/** The average color around a point between pixels, blended from the averages around the pixels next to it. */
const averageBetween = (image: RgbaImage, x: number, y: number) => {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = x - left;
  const down = y - top;
  const corners = [
    [averageAround(image, left, top), (1 - across) * (1 - down)],
    [averageAround(image, left + 1, top), across * (1 - down)],
    [averageAround(image, left, top + 1), (1 - across) * down],
    [averageAround(image, left + 1, top + 1), across * down],
  ] as const;
  return [0, 1, 2, 3].map((channel) =>
    corners.reduce((sum, [average, weight]) => sum + average[channel]! * weight, 0),
  );
};

/**
 * Whether a pixel matches the other image where it moved to. A box that moved
 * by part of a pixel is drawn anew around its edges, and text is drawn anew
 * with its smoothing, so then a color between those of the pixels around that
 * spot, a match next to it, or the same average color around it counts too.
 */
const matchesAt = (from: RgbaImage, pixel: number, to: RgbaImage, x: number, y: number) => {
  const nearX = Math.round(x);
  const nearY = Math.round(y);
  const reach = Math.abs(x - nearX) < SUBPIXEL && Math.abs(y - nearY) < SUBPIXEL ? 0 : 1;
  if (
    reach === 1 &&
    (sameAsColor(from.data, pixel * 4, sampleBetween(to, x, y)) ||
      sameAsColor(from.data, pixel * 4, withinRange(from, pixel, to, x, y)) ||
      sameColors(
        pack(
          ...(averageAround(from, pixel % from.width, Math.floor(pixel / from.width)) as [
            number,
            number,
            number,
            number,
          ]),
        ),
        pack(...(averageBetween(to, x, y) as [number, number, number, number])),
      ))
  ) {
    return true;
  }
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const targetX = nearX + dx;
      const targetY = nearY + dy;
      if (
        targetX >= 0 &&
        targetY >= 0 &&
        targetX < to.width &&
        targetY < to.height &&
        samePixel(from.data, pixel * 4, to.data, (targetY * to.width + targetX) * 4)
      ) {
        return true;
      }
    }
  }
  return false;
};

/**
 * Whether the pixel is what a nearby box showed on the other side before it
 * moved or resized. Only a box that could have painted the pixel can explain
 * it: the box that shows there, or one painted over it, like a dialog whose
 * shadow falls on the page.
 */
const explainedByMotion = (from: Side, to: Side, x: number, y: number, owner: number) => {
  const shownPaint = owner >= 0 ? from.tree.nodes[owner]!.paint : -1;
  return cellAt(from.movers, x, y).some((index) => {
    const node = from.tree.nodes[index]!;
    const other = from.counterpart[index]!;
    if (other < 0 || node.paint < shownPaint || !inside(node.visible!, x, y, node.ink + ROUNDING)) {
      return false;
    }
    const target = to.tree.nodes[other]!;
    const point = mapPoint(node, target, x, y);
    return (
      target.visible !== null &&
      inside(target.visible, point.x, point.y, target.ink + ROUNDING) &&
      matchesAt(from.image, y * from.image.width + x, to.image, point.x, point.y)
    );
  });
};

/** The plain background color a box shows on the other side, as 0xRRGGBBAA, or -1 when it shows none. */
const backgroundOnOtherSide = (from: Side, to: Side, owner: number) => {
  if (owner === CANVAS) {
    return to.tree.canvas;
  }
  const other = to.tree.nodes[from.counterpart[owner]!];
  return other?.fill === "opaque" && other.visible !== null ? other.background : -1;
};

/**
 * Whether the pixel only shows a plain background that's the same on the other
 * side, under any unchanged see-through boxes, like a dialog's backdrop.
 */
const explainedByBackground = (from: Side, to: Side, x: number, y: number) => {
  const { owner, layers } = backgroundAt(from, x, y);
  if (owner === NO_BACKGROUND) {
    return false;
  }
  const color = backgroundOnOtherSide(from, to, owner);
  const shown = [...layers]
    .reverse()
    .reduce((below, layer) => paintOver(from.tree.nodes[layer]!.background, below), color);
  return color >= 0 && sameAsColor(from.image.data, (y * from.image.width + x) * 4, shown);
};

/**
 * Whether what shows at the pixel can't be seen there on the other side, because
 * it's covered by something painted over it or clipped out of view. What covered
 * or uncovered it is the change. A box made invisible on the other side isn't
 * covered: hiding it is the change.
 */
const explainedByCover = (from: Side, to: Side, x: number, y: number, owner: number) => {
  const other = owner >= 0 ? from.counterpart[owner]! : -1;
  if (other < 0 || to.tree.nodes[other]!.hidden) {
    return false;
  }
  const target = to.tree.nodes[other]!;
  const point = mapPoint(from.tree.nodes[owner]!, target, x, y);
  const targetX = Math.round(point.x);
  const targetY = Math.round(point.y);
  if (
    !target.visible ||
    !inside(target.visible, targetX, targetY) ||
    targetX >= to.image.width ||
    targetY >= to.image.height
  ) {
    return true;
  }
  const top = ownerAt(to, targetX, targetY);
  return (
    top >= 0 &&
    top !== other &&
    to.tree.nodes[top]!.paint > target.paint &&
    !isWithin(to.tree, top, other)
  );
};

/**
 * The box an unexplained pixel is the change of: the innermost box it's in,
 * painted or not, among those painted no lower than what shows there, leaving
 * out unchanged see-through boxes. A pixel inside an outlined button belongs
 * to the button, though the card behind it shows through, but one under a
 * dialog doesn't belong to the page.
 */
const holderAt = (side: Side, x: number, y: number, owner: number) => {
  const lowest = owner >= 0 ? side.tree.nodes[owner]!.paint : -1;
  const candidates = cellAt(side.movers, x, y).filter((index) => {
    const node = side.tree.nodes[index]!;
    return (
      node.visible !== null &&
      node.paint >= lowest &&
      inside(node.visible, x, y) &&
      !(side.seeThrough[index] && paintsAt(node, x, y) === 1)
    );
  });
  return candidates.reduce((best, index) => {
    if (best < 0) {
      return index;
    }
    const node = side.tree.nodes[index]!;
    const held = side.tree.nodes[best]!;
    return node.depth > held.depth || (node.depth === held.depth && node.paint < held.paint)
      ? index
      : best;
  }, owner);
};

/** What the changed pixels of one side show. */
export type Explanation = {
  /** Per box, the changed pixels it shows that nothing explains. */
  residue: Int32Array;
  /** Changed pixels nothing explains where no box shows, one byte per pixel of the image. */
  loose: Uint8Array;
};

/**
 * Sorts out the pixels that changed between the two images, as seen from one
 * of them: a pixel is explained when it moved with a box, shows a background
 * that didn't change, or is hidden on the other side. The rest is residue, the
 * change itself, counted on the box that shows it.
 */
export const explainChanges = (from: Side, to: Side, changed: DiffMask): Explanation => {
  const { width, height } = from.image;
  const residue = new Int32Array(from.tree.nodes.length);
  const loose = new Uint8Array(width * height);
  for (let y = 0; y < Math.min(height, changed.height); y++) {
    for (let x = 0; x < Math.min(width, changed.width); x++) {
      if (!changed.mask[y * changed.width + x]) {
        continue;
      }
      const owner = ownerAt(from, x, y);
      if (
        explainedByMotion(from, to, x, y, owner) ||
        explainedByBackground(from, to, x, y) ||
        explainedByCover(from, to, x, y, owner)
      ) {
        continue;
      }
      const holder = holderAt(from, x, y, owner);
      if (holder >= 0) {
        residue[holder]!++;
      } else {
        loose[y * width + x] = 1;
      }
    }
  }
  return { residue, loose };
};
