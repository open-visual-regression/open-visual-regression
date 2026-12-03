import type { Layout, LayoutBox } from "../layout";
import type { Rect } from "../types";

/** A layout box in screenshot pixels, with its place in the tree and a hash of everything in it. */
export type ElementNode = Omit<LayoutBox, "visible"> & {
  index: number;
  children: number[];
  depth: number;
  /** The pixels of the box that show after clipping, or null when none do. */
  visible: Rect | null;
  /** Hash of what the box is and what it holds, but not where it sits, its size or its look. */
  hash: number;
  /** What a box is, loosely: two boxes with the same kind can be the same element changed. */
  kindKey: string;
};

export type ElementTree = {
  nodes: ElementNode[];
  roots: number[];
  /** The color the page shows where no box paints, as 0xRRGGBBAA. */
  canvas: number;
};

const combine = (seed: number, value: number) => Math.imul(seed ^ value, 16777619) >>> 0;

const hashString = (text: string) =>
  Array.from(text).reduce((value, char) => combine(value, char.charCodeAt(0)), 2166136261);

const scaleRect = ([x, y, width, height]: [number, number, number, number], scale: number): Rect =>
  scale === 1
    ? { x, y, width, height }
    : {
        x: Math.round(x * scale),
        y: Math.round(y * scale),
        width: Math.round((x + width) * scale) - Math.round(x * scale),
        height: Math.round((y + height) * scale) - Math.round(y * scale),
      };

/** Builds the tree of a layout in screenshot pixels, `scale` of them to each CSS pixel. */
export const buildTree = (layout: Layout, scale: number): ElementTree => {
  const children = layout.boxes.map((): number[] => []);
  layout.boxes.forEach((box, index) => children[box.parent]?.push(index));
  const depths: number[] = [];
  layout.boxes.forEach((box) => depths.push(box.parent >= 0 ? depths[box.parent]! + 1 : 0));
  const hashes = new Uint32Array(layout.boxes.length);
  for (let index = layout.boxes.length - 1; index >= 0; index--) {
    const box = layout.boxes[index]!;
    hashes[index] = children[index]!.reduce(
      (hash, child) => combine(hash, hashes[child]!),
      hashString([box.kind, box.tag, box.role, box.label, box.text].join("|")),
    );
  }
  const nodes = layout.boxes.map(
    (box, index): ElementNode => ({
      ...box,
      x: box.x * scale,
      y: box.y * scale,
      width: box.width * scale,
      height: box.height * scale,
      border: box.border.map((side) => side * scale) as LayoutBox["border"],
      ink: Math.ceil(box.ink * scale),
      margin: box.margin.map((side) => side * scale) as LayoutBox["margin"],
      visible: box.visible ? scaleRect(box.visible, scale) : null,
      index,
      children: children[index]!,
      depth: depths[index]!,
      hash: hashes[index]!,
      kindKey: `${box.kind}|${box.tag}|${box.role}`,
    }),
  );
  return {
    nodes,
    roots: nodes.filter((node) => node.parent < 0).map((node) => node.index),
    canvas: layout.canvas,
  };
};

/** Whether a node sits inside another one, or is it. */
export const isWithin = (tree: ElementTree, index: number, ancestor: number): boolean =>
  index === ancestor || (index >= 0 && isWithin(tree, tree.nodes[index]!.parent, ancestor));

/** The box a reviewer sees for a node: a text line stands for the element it belongs to. */
export const shownNode = (tree: ElementTree, index: number) => {
  const node = tree.nodes[index]!;
  return node.kind === "text" && node.parent >= 0 ? node.parent : index;
};
