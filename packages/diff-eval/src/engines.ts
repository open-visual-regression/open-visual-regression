import { alignedDiff } from "@ovr/diff-analysis/alignedDiff";
import { elementDiff, type Mark } from "@ovr/diff-analysis/elements/elementDiff";
import type { RgbaImage } from "@ovr/diff-analysis/image";
import { diffInPlace } from "@ovr/diff-analysis/inPlace";
import type { Layout } from "@ovr/diff-analysis/layout";
import { changedAreas } from "@ovr/diff-analysis/renderDiff";
import type { DiffMask, TwoSidedDiff } from "@ovr/diff-analysis/types";

export type Capture = { image: RgbaImage; layout: Layout };

/** The boxes an engine marks on each image. */
export type EngineMarks = { baseline: Mark[]; current: Mark[] };

const areasOf = ({ mask, width, height }: DiffMask): Mark[] =>
  changedAreas(mask, width, height).map((area) => ({
    ...area,
    kind: "changed",
    reason: "pixels",
    label: "",
    covers: [],
  }));

const fromMasks = (diff: TwoSidedDiff): EngineMarks => ({
  baseline: areasOf(diff.baseline),
  current: areasOf(diff.current),
});

/** Each way OVR can diff two captures, as the boxes it marks. */
export const ENGINES = {
  elements: (baseline: Capture, current: Capture): EngineMarks => {
    const diff = elementDiff(baseline.image, current.image, baseline.layout, current.layout);
    return diff ?? fromMasks(alignedDiff(baseline.image, current.image));
  },
  smart: (baseline: Capture, current: Capture): EngineMarks =>
    fromMasks(alignedDiff(baseline.image, current.image)),
  exact: (baseline: Capture, current: Capture): EngineMarks =>
    fromMasks(diffInPlace(baseline.image, current.image)),
} as const;

export type EngineName = keyof typeof ENGINES;
