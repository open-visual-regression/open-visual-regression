import type { Rect } from "@ovr/diff-analysis/types";

import type { Mutation, TruthBox } from "./inPage";

/** What a correct diff marks for a mutation, on each side. */
export type GroundTruth = {
  baseline: Rect[];
  current: Rect[];
  /** Elements that only moved or resized because of the change, and shouldn't be marked. */
  movedOnly: { baseline: Rect[]; current: Rect[] };
  /** Identical copies of an added or removed element, which a diff can't tell apart from it. */
  twins: { baseline: Rect[]; current: Rect[] };
  /** Whether the changed element exists on both sides, so a diff should mark it on both. */
  twoSided: boolean;
};

const MOVED = 0.5;

const toRect = (box: TruthBox): Rect => ({
  x: Math.round(box.x),
  y: Math.round(box.y),
  width: Math.round(box.x + box.width) - Math.round(box.x),
  height: Math.round(box.y + box.height) - Math.round(box.y),
});

/**
 * The elements a mutation changed itself: the one it was applied to, every
 * element whose layout-independent styles or own text changed, and every
 * element added or removed.
 */
export const groundTruth = (
  mutation: Mutation,
  before: TruthBox[],
  after: TruthBox[],
): GroundTruth => {
  const beforeById = new Map(before.map((box) => [box.id, box]));
  const afterById = new Map(after.map((box) => [box.id, box]));
  const changed = new Set<number>([
    ...(mutation.type === "insert" || mutation.target === null ? [] : [mutation.target]),
    ...after
      .filter((box) => {
        const old = beforeById.get(box.id);
        return !old || old.look !== box.look || old.text !== box.text;
      })
      .map((box) => box.id),
    ...before.filter((box) => !afterById.has(box.id)).map((box) => box.id),
  ]);
  const shownRects = (boxes: TruthBox[]) => boxes.filter((box) => box.shown).map(toRect);
  const movedOnly = after.filter((box) => {
    const old = beforeById.get(box.id);
    return (
      old !== undefined &&
      !changed.has(box.id) &&
      box.shown &&
      (Math.abs(old.x - box.x) > MOVED ||
        Math.abs(old.y - box.y) > MOVED ||
        Math.abs(old.width - box.width) > MOVED ||
        Math.abs(old.height - box.height) > MOVED)
    );
  });
  const twinsOf = (boxes: TruthBox[], root: TruthBox | undefined) =>
    root
      ? shownRects(
          boxes.filter(
            (box) => box.id !== root.id && box.parent === root.parent && box.shape === root.shape,
          ),
        )
      : [];
  const insertedRoot = after.find((box) => !beforeById.has(box.id) && beforeById.has(box.parent));
  const removedRoot =
    mutation.type === "remove" ? beforeById.get(mutation.target ?? -1) : undefined;
  return {
    twins: {
      baseline: twinsOf(before, removedRoot),
      current: twinsOf(
        after.filter((box) => beforeById.has(box.id)),
        insertedRoot,
      ),
    },
    baseline: shownRects(before.filter((box) => changed.has(box.id))),
    current: shownRects(after.filter((box) => changed.has(box.id))),
    movedOnly: {
      baseline: shownRects(movedOnly.map((box) => beforeById.get(box.id)!)),
      current: shownRects(movedOnly),
    },
    twoSided:
      mutation.type !== "insert" &&
      mutation.target !== null &&
      beforeById.has(mutation.target) &&
      afterById.has(mutation.target),
  };
};

const rasterize = (rects: Rect[], width: number, height: number) => {
  const mask = new Uint8Array(width * height);
  rects.forEach(({ x, y, width: rectWidth, height: rectHeight }) => {
    const left = Math.max(0, x);
    const right = Math.min(width, x + rectWidth);
    for (let row = Math.max(0, y); row < Math.min(height, y + rectHeight); row++) {
      if (right > left) {
        mask.fill(1, row * width + left, row * width + right);
      }
    }
  });
  return mask;
};

const count = (mask: Uint8Array, ...others: Uint8Array[]) => {
  let total = 0;
  for (let index = 0; index < mask.length; index++) {
    if (mask[index] && others.every((other) => other[index])) {
      total++;
    }
  }
  return total;
};

const intersects = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export type SideScore = {
  /** Whether any mark touches what changed. */
  hit: boolean;
  /** Share of the changed pixels of what changed that marks cover, or null when none of them changed. */
  coverage: number | null;
  /** Marked area outside what changed, as a multiple of the area of what changed. */
  spill: number;
  /** Marks that touch nothing that changed. */
  falseMarks: number;
  /** Whether a mark covers part of an element that only moved. */
  movedOnly: boolean;
  /** Marks that touch what changed. */
  fragments: number;
};

/** Scores one side's marks against the ground truth, given that side's changed pixels. */
export const scoreSide = (
  marks: Rect[],
  truth: Rect[],
  twins: Rect[],
  movedOnly: Rect[],
  changed: Uint8Array,
  width: number,
  height: number,
): SideScore => {
  const truthMask = rasterize(truth, width, height);
  const markMask = rasterize(marks, width, height);
  const movedMask = rasterize(movedOnly, width, height);
  const outside = Uint8Array.from(truthMask, (value) => (value ? 0 : 1));
  const changedInTruth = count(changed, truthMask);
  const touching = marks.filter((mark) =>
    [...truth, ...twins].some((rect) => intersects(mark, rect)),
  );
  return {
    hit: touching.length > 0,
    coverage: changedInTruth === 0 ? null : count(changed, truthMask, markMask) / changedInTruth,
    spill: truth.length === 0 ? 0 : count(markMask, outside) / Math.max(1, count(truthMask)),
    falseMarks: marks.length - touching.length,
    movedOnly: count(markMask, movedMask, outside) > 0,
    fragments: touching.length,
  };
};

export type CaseScore = {
  miss: boolean;
  paired: boolean | null;
  blank: boolean;
  clean: boolean;
  falseMarks: number;
  movedOnly: boolean;
  coverage: number | null;
  spill: number;
  fragments: number;
};

export const scoreCase = (
  baseline: SideScore,
  current: SideScore,
  truth: GroundTruth,
  markCount: number,
): CaseScore => {
  const miss = !baseline.hit && !current.hit;
  const paired = truth.twoSided ? baseline.hit && current.hit : null;
  const falseMarks = baseline.falseMarks + current.falseMarks;
  const coverages = [baseline.coverage, current.coverage].filter(
    (value): value is number => value !== null,
  );
  return {
    miss,
    paired,
    blank: markCount === 0,
    clean: !miss && paired !== false && falseMarks === 0,
    falseMarks,
    movedOnly: baseline.movedOnly || current.movedOnly,
    coverage:
      coverages.length === 0
        ? null
        : coverages.reduce((sum, value) => sum + value, 0) / coverages.length,
    spill: Math.max(baseline.spill, current.spill),
    fragments: Math.max(baseline.fragments, current.fragments),
  };
};
