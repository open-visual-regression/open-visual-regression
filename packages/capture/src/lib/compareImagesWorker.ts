import pixelmatch from "pixelmatch";
import sharp from "sharp";

import type { DiffHighlight } from "@ovr/api/contracts/settings";
import { alignedDiff } from "@ovr/diff-analysis/alignedDiff";
import { elementDiff, type ElementDiff } from "@ovr/diff-analysis/elements/elementDiff";
import { renderMarks } from "@ovr/diff-analysis/elements/render";
import { padToCanvas, PIXELMATCH_THRESHOLD, type RgbaImage } from "@ovr/diff-analysis/image";
import { diffInPlace } from "@ovr/diff-analysis/inPlace";
import { decodeLayout } from "@ovr/diff-analysis/layout";
import { paintDiff, renderDiff } from "@ovr/diff-analysis/renderDiff";
import type { TwoSidedDiff } from "@ovr/diff-analysis/types";

export type CompareImagesTask = {
  capture: Uint8Array;
  baseline: Uint8Array;
  /** Gzipped layouts recorded with each screenshot, to outline the elements that changed in a smart diff. */
  captureLayout?: Uint8Array | null;
  baselineLayout?: Uint8Array | null;
  withDiffImage: boolean;
  diffHighlight: DiffHighlight;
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

const decodePng = async (image: Uint8Array): Promise<RgbaImage> => {
  const { data, info } = await sharp(image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

const encodePng = ({ data, width, height }: RgbaImage): Promise<Buffer> =>
  sharp(data, { raw: { width, height, channels: 4 } })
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
}: CompareImagesTask): Promise<CompareImagesResult> => {
  const [captureImage, baselineImage] = await Promise.all([
    decodePng(capture),
    decodePng(baseline),
  ]);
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
            encodePng(renderMarks(elements.current, captureImage, "current")),
            encodePng(renderMarks(elements.baseline, baselineImage, "baseline")),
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
          encodePng(draw(diff.current, "current")),
          encodePng(draw(diff.baseline, "baseline")),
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
