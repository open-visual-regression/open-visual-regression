import pixelmatch from "pixelmatch";
import sharp from "sharp";

import { alignedDiff } from "@ovr/diff-analysis/alignedDiff";
import { elementDiff, type ElementDiff } from "@ovr/diff-analysis/elements/elementDiff";
import { renderMarks } from "@ovr/diff-analysis/elements/render";
import { padToCanvas, PIXELMATCH_THRESHOLD, type RgbaImage } from "@ovr/diff-analysis/image";
import { diffInPlace } from "@ovr/diff-analysis/inPlace";
import { decodeLayout } from "@ovr/diff-analysis/layout";
import { paintDiff, renderDiff } from "@ovr/diff-analysis/renderDiff";
import type { TwoSidedDiff } from "@ovr/diff-analysis/types";
import type { DiffHighlight } from "@ovr/storybook-compat/parameters";

import { atCommonScale } from "./commonScale";
import { rawPipeline, rawRgba } from "./rawImage";

export type CompareImagesTask = {
  capture: Uint8Array;
  baseline: Uint8Array;
  /** Gzipped layouts recorded with each screenshot, to outline the elements that changed in a smart diff. */
  captureLayout?: Uint8Array | null;
  baselineLayout?: Uint8Array | null;
  withDiffImage: boolean;
  diffHighlight: DiffHighlight;
  /** Image pixels per CSS pixel in each screenshot. */
  captureScale?: number;
  baselineScale?: number;
};

export type CompareImagesResult = {
  pixelDiffCount: number;
  diffPercent: number;
  /** Overlay for the new image, tinting what was added or changed. */
  diffImage: Uint8Array | null;
  /** Overlay for the baseline, tinting what was removed or changed. */
  baselineDiffImage: Uint8Array | null;
  /** Why outlining elements failed, when the screenshots were compared alone instead. */
  elementDiffError?: string;
};

sharp.cache(false);

const decodePng = (image: Uint8Array) => rawRgba(sharp(image));

type ImageSize = { width: number; height: number };

/** Encodes an overlay, resized to `size` when it was drawn at another scale than its image. */
const encodePng = (image: RgbaImage, size?: ImageSize) =>
  (size && (size.width !== image.width || size.height !== image.height)
    ? rawPipeline(image).resize(size.width, size.height, { fit: "fill", kernel: "nearest" })
    : rawPipeline(image)
  )
    .png()
    .toBuffer();

/** Counts the pixels that differ in place, without drawing anything. */
const countChangedPixels = (
  baseline: RgbaImage,
  capture: RgbaImage,
  width: number,
  height: number,
) =>
  pixelmatch(
    padToCanvas(baseline, width, height).data,
    padToCanvas(capture, width, height).data,
    undefined,
    width,
    height,
    { threshold: PIXELMATCH_THRESHOLD },
  );

/**
 * Finds the elements that changed when both screenshots have a layout that
 * fits them. A failure leaves the screenshots to be compared alone.
 */
const outlineElements = (
  baselineImage: RgbaImage,
  captureImage: RgbaImage,
  baselineLayout: Uint8Array | null | undefined,
  captureLayout: Uint8Array | null | undefined,
): { elements: ElementDiff | null; error?: string } => {
  const baseline = decodeLayout(baselineLayout ?? null);
  const current = decodeLayout(captureLayout ?? null);
  if (!baseline || !current) {
    return { elements: null };
  }
  try {
    return { elements: elementDiff(baselineImage, captureImage, baseline, current) };
  } catch (error) {
    return { elements: null, error: error instanceof Error ? error.message : String(error) };
  }
};

const compareImages = async ({
  capture,
  baseline,
  captureLayout,
  baselineLayout,
  withDiffImage,
  diffHighlight,
  captureScale = 1,
  baselineScale = 1,
}: CompareImagesTask): Promise<CompareImagesResult> => {
  const [captureOriginal, baselineOriginal] = await Promise.all([
    decodePng(capture),
    decodePng(baseline),
  ]);
  const { baseline: baselineImage, capture: captureImage } = await atCommonScale(
    baselineOriginal,
    captureOriginal,
    baselineScale,
    captureScale,
  );
  // Overlays are drawn at the scale the screenshots were compared at, then sized to their own image.
  const captureSize = { width: captureOriginal.width, height: captureOriginal.height };
  const baselineSize = { width: baselineOriginal.width, height: baselineOriginal.height };
  const width = Math.max(captureImage.width, baselineImage.width);
  const height = Math.max(captureImage.height, baselineImage.height);

  const diffPercent = (count: number) => (count / (width * height)) * 100;

  if (!withDiffImage) {
    const count = countChangedPixels(baselineImage, captureImage, width, height);
    return {
      pixelDiffCount: count,
      diffPercent: diffPercent(count),
      diffImage: null,
      baselineDiffImage: null,
    };
  }

  const outlined =
    diffHighlight === "smart"
      ? outlineElements(baselineImage, captureImage, baselineLayout, captureLayout)
      : { elements: null };
  const { elements } = outlined;
  if (elements) {
    const count = elements.plainChangedPixelCount;
    const [diffImage, baselineDiffImage] =
      count > 0
        ? await Promise.all([
            encodePng(renderMarks(elements.current, captureImage, "current"), captureSize),
            encodePng(renderMarks(elements.baseline, baselineImage, "baseline"), baselineSize),
          ])
        : [null, null];
    return { pixelDiffCount: count, diffPercent: diffPercent(count), diffImage, baselineDiffImage };
  }

  // Pass or fail always uses the plain pixel count.
  const diff: TwoSidedDiff =
    diffHighlight === "smart"
      ? alignedDiff(baselineImage, captureImage)
      : diffInPlace(baselineImage, captureImage);
  const count = diff.plainChangedPixelCount;
  const draw = diffHighlight === "smart" ? renderDiff : paintDiff;
  // Both overlays are written even when one side has nothing marked, like a
  // change that only added content: a baseline overlay is how the snapshot
  // page tells these diffs from older ones, which only have the new image's.
  const [diffImage, baselineDiffImage] =
    count > 0
      ? await Promise.all([
          encodePng(draw(diff.current, "current"), captureSize),
          encodePng(draw(diff.baseline, "baseline"), baselineSize),
        ])
      : [null, null];

  return {
    pixelDiffCount: count,
    diffPercent: diffPercent(count),
    diffImage,
    baselineDiffImage,
    elementDiffError: outlined.error,
  };
};

export default compareImages;
