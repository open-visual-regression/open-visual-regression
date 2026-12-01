import type { RgbaImage } from "../image";
import { cropMask, diffPixels } from "../inPlace";
import type { Layout } from "../layout";
import { changedAreas } from "../renderDiff";
import type { Rect } from "../types";
import { explainChanges } from "./explain";
import { geometrySources } from "./geometry";
import { matchElements } from "./match";
import { buildGrid, cellsIn, ownerAt, ROUNDING, type Side } from "./paint";
import { buildTree, isWithin, shownNode, type ElementNode, type ElementTree } from "./tree";

export type MarkKind = "changed" | "added" | "removed" | "moved";

/** Why an element is marked. */
export type MarkReason = "added" | "removed" | "resized" | "moved" | "text" | "pixels";

type Marked = { kind: MarkKind; reason: MarkReason };

/** A box marked on one image, around an element or pixels that changed. */
export type Mark = Rect &
  Marked & {
    label: string;
    /** Boxes painted over the element, like an open dialog, where the mark doesn't show. */
    covers: Rect[];
  };

export type ElementDiff = {
  baseline: Mark[];
  current: Mark[];
  /** Pixels a plain position-by-position comparison counts as changed. */
  plainChangedPixelCount: number;
};

/** Fewer changed pixels than this on an element are noise, not a change to it. */
const MIN_PIXELS = 4;

/** How many of the elements a move or resize pushed along are looked at for a visible change. */
const MAX_AFFECTED = 64;

const PRIORITY: Record<MarkReason, number> = {
  added: 5,
  removed: 5,
  resized: 4,
  moved: 3,
  text: 2,
  pixels: 1,
};

type SideName = "baseline" | "current";

const sameBox = (a: ElementNode, b: ElementNode) =>
  Math.abs(a.x - b.x) <= 0.05 &&
  Math.abs(a.y - b.y) <= 0.05 &&
  Math.abs(a.width - b.width) <= 0.05 &&
  Math.abs(a.height - b.height) <= 0.05;

const sideOf = (
  image: RgbaImage,
  tree: ElementTree,
  counterpart: Int32Array,
  other: ElementTree,
): Side => ({
  image,
  tree,
  counterpart,
  painters: buildGrid(
    tree,
    image,
    () => 0,
    (a, b) => b.paint - a.paint,
  ),
  movers: buildGrid(
    tree,
    image,
    (node) => node.ink + ROUNDING,
    (a, b) => b.depth - a.depth || b.paint - a.paint,
  ),
  seeThrough: Uint8Array.from(tree.nodes, (node) => {
    const twin = other.nodes[counterpart[node.index]!];
    return twin &&
      node.fill === "translucent" &&
      twin.fill === node.fill &&
      twin.background === node.background &&
      sameBox(node, twin)
      ? 1
      : 0;
  }),
});

const subtreeSums = (tree: ElementTree, counts: Int32Array) => {
  const sums = Int32Array.from(counts);
  for (let index = tree.nodes.length - 1; index >= 0; index--) {
    const parent = tree.nodes[index]!.parent;
    if (parent >= 0) {
      sums[parent]! += sums[index]!;
    }
  }
  return sums;
};

const outermostUnmatched = (tree: ElementTree, counterpart: Int32Array, index: number): number => {
  const parent = tree.nodes[index]!.parent;
  return parent >= 0 && counterpart[parent]! < 0
    ? outermostUnmatched(tree, counterpart, parent)
    : index;
};

const hasMarkedAncestor = (tree: ElementTree, marks: Map<number, Marked>, index: number): boolean =>
  index >= 0 && (marks.has(index) || hasMarkedAncestor(tree, marks, tree.nodes[index]!.parent));

const intersects = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The opaque boxes painted over an element, which hide its mark where they cover it. */
const coversOf = (side: Side, index: number): Rect[] => {
  const node = side.tree.nodes[index]!;
  return cellsIn(side.painters, node.visible!)
    .map((other) => side.tree.nodes[other]!)
    .filter(
      (other) =>
        other.paint > node.paint &&
        (other.fill === "opaque" || other.leaf) &&
        other.visible !== null &&
        intersects(other.visible, node.visible!) &&
        !isWithin(side.tree, other.index, index) &&
        !isWithin(side.tree, index, other.index),
    )
    .map((other) => other.visible!);
};

/**
 * How many changed pixels show inside an element, up to `needed`: those it or
 * what's in it paints, or what shows through it, but not those of anything
 * painted over it, like a dialog on top.
 */
const changedPixelsUnder = (
  side: Side,
  index: number,
  mask: Uint8Array,
  maskWidth: number,
  needed: number,
) => {
  const node = side.tree.nodes[index]!;
  const area = node.visible;
  if (!area || needed <= 0) {
    return 0;
  }
  const found = { count: 0 };
  for (let y = Math.max(area.y, 0); y < Math.min(area.y + area.height, side.image.height); y++) {
    for (
      let x = Math.max(area.x, 0);
      x < Math.min(area.x + area.width, side.image.width, maskWidth);
      x++
    ) {
      if (!mask[y * maskWidth + x]) {
        continue;
      }
      const owner = ownerAt(side, x, y);
      const covered =
        owner >= 0 &&
        side.tree.nodes[owner]!.paint > node.paint &&
        !isWithin(side.tree, owner, index);
      if (!covered && ++found.count >= needed) {
        return found.count;
      }
    }
  }
  return found.count;
};

const looseMarks = (mask: Uint8Array, { width, height }: RgbaImage): Mark[] =>
  changedAreas(mask, width, height).map((area) => ({
    ...area,
    kind: "changed",
    reason: "pixels",
    label: "",
    covers: [],
  }));

/**
 * Diffs two screenshots element by element, using the boxes recorded with
 * each, and marks the elements that changed themselves: on both images when
 * they changed, on the current image when they were added and on the baseline
 * when they were removed. Changed pixels are the only evidence: an element is
 * marked only where its pixels changed, and every changed pixel is either
 * explained, as moved with its element, a background that didn't change or
 * covered up, or marked. Elements that only moved or resized because
 * something near them did aren't marked.
 *
 * Returns null when the layouts don't fit their screenshots.
 */
export const elementDiff = (
  baselineImage: RgbaImage,
  currentImage: RgbaImage,
  baselineLayout: Layout,
  currentLayout: Layout,
): ElementDiff | null => {
  const scale = baselineImage.width / baselineLayout.width;
  if (!(scale > 0) || Math.abs(currentImage.width / currentLayout.width - scale) > 0.001) {
    return null;
  }
  const plain = diffPixels(baselineImage, currentImage);
  if (plain.count === 0) {
    return { baseline: [], current: [], plainChangedPixelCount: 0 };
  }

  const baseline = buildTree(baselineLayout, scale);
  const current = buildTree(currentLayout, scale);
  const match = matchElements(baseline, current);
  const { currentOf, baselineOf } = match;
  const sides: Record<SideName, Side> = {
    baseline: sideOf(baselineImage, baseline, currentOf, current),
    current: sideOf(currentImage, current, baselineOf, baseline),
  };
  const explained = {
    baseline: explainChanges(sides.baseline, sides.current, plain),
    current: explainChanges(sides.current, sides.baseline, plain),
  };

  const textChanged = Uint8Array.from(baseline.nodes, (node) => {
    const twin = current.nodes[currentOf[node.index]!];
    return node.kind === "text" && (!twin || twin.text !== node.text) ? 1 : 0;
  });
  const contentChanged = Uint8Array.from(baseline.nodes, (node) => {
    const twin = currentOf[node.index]!;
    return textChanged[node.index] ||
      explained.baseline.residue[node.index]! >= MIN_PIXELS ||
      (twin >= 0 && explained.current.residue[twin]! >= MIN_PIXELS)
      ? 1
      : 0;
  });
  const textInside = subtreeSums(baseline, Int32Array.from(textChanged));

  const marked: Record<SideName, Map<number, Marked>> = { baseline: new Map(), current: new Map() };
  const put = (side: SideName, index: number, mark: Marked) => {
    const existing = marked[side].get(index);
    if (!existing || PRIORITY[mark.reason] > PRIORITY[existing.reason]) {
      marked[side].set(index, mark);
    }
  };
  const markBoth = (side: SideName, index: number, mark: Marked) => {
    const other: SideName = side === "baseline" ? "current" : "baseline";
    const twin = sides[side].counterpart[index]!;
    put(side, index, mark);
    if (twin >= 0 && sides[other].tree.nodes[twin]!.visible) {
      put(other, twin, mark);
    }
  };
  const reasonFor = (side: SideName, index: number): MarkReason => {
    const before = side === "baseline" ? index : baselineOf[index]!;
    return before >= 0 && textInside[before]! > 0 ? "text" : "pixels";
  };

  (["baseline", "current"] as const).forEach((side) => {
    const { tree, counterpart } = sides[side];
    explained[side].residue.forEach((count, index) => {
      if (count < MIN_PIXELS) {
        return;
      }
      if (counterpart[index]! >= 0) {
        const shown = shownNode(tree, index);
        markBoth(side, shown, { kind: "changed", reason: reasonFor(side, shown) });
        return;
      }
      const root = outermostUnmatched(tree, counterpart, index);
      const { kind, parent } = tree.nodes[root]!;
      if (kind === "text" && parent >= 0) {
        markBoth(side, parent, { kind: "changed", reason: "text" });
        return;
      }
      put(
        side,
        root,
        side === "current"
          ? { kind: "added", reason: "added" }
          : { kind: "removed", reason: "removed" },
      );
    });
  });

  const changedUnder = (side: SideName, index: number, needed: number) =>
    changedPixelsUnder(sides[side], index, plain.mask, plain.width, needed);
  const showsChange = (elements: number[]) =>
    elements.slice(0, MAX_AFFECTED).reduce((found, element) => {
      if (found >= MIN_PIXELS) {
        return found;
      }
      const before = found + changedUnder("baseline", element, MIN_PIXELS - found);
      const twin = currentOf[element]!;
      return twin >= 0 ? before + changedUnder("current", twin, MIN_PIXELS - before) : before;
    }, 0) >= MIN_PIXELS;
  const restyled = Uint8Array.from(baseline.nodes, (node) => {
    const twin = current.nodes[currentOf[node.index]!];
    return twin && twin.authored !== node.authored ? 1 : 0;
  });
  geometrySources(baseline, current, match, contentChanged, restyled).forEach(
    ({ change, affected }, index) => {
      if (!showsChange(affected)) {
        return;
      }
      markBoth(
        "baseline",
        shownNode(baseline, index),
        change === "resized"
          ? { kind: "changed", reason: "resized" }
          : { kind: "moved", reason: "moved" },
      );
    },
  );

  const marksOf = (side: SideName): Mark[] => {
    const { tree } = sides[side];
    return [...marked[side]]
      .filter(([index]) => !hasMarkedAncestor(tree, marked[side], tree.nodes[index]!.parent))
      .flatMap(([index, mark]) => {
        const { visible, label } = tree.nodes[index]!;
        return visible
          ? [{ ...visible, ...mark, label, covers: coversOf(sides[side], index) }]
          : [];
      });
  };
  const result = {
    baseline: [...marksOf("baseline"), ...looseMarks(explained.baseline.loose, baselineImage)],
    current: [...marksOf("current"), ...looseMarks(explained.current.loose, currentImage)],
  };
  if (result.baseline.length > 0 || result.current.length > 0) {
    return { ...result, plainChangedPixelCount: plain.count };
  }
  return {
    baseline: looseMarks(cropMask(plain.mask, plain.width, baselineImage).mask, baselineImage),
    current: looseMarks(cropMask(plain.mask, plain.width, currentImage).mask, currentImage),
    plainChangedPixelCount: plain.count,
  };
};
