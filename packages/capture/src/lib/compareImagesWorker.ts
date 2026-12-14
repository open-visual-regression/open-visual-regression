import pixelmatch from "pixelmatch";
import sharp from "sharp";

import type { DiffHighlight } from "@ovr/api/contracts/settings";
import { alignedDiff } from "@ovr/diff-analysis/alignedDiff";
import { elementDiff, type ElementDiff } from "@ovr/diff-analysis/elements/elementDiff";
import { renderMarks } from "@ovr/diff-analysis/elements/render";
import { padToCanvas, PIXELMATCH_THRESHOLD, type RgbaImage } from "@ovr/diff-analysis/image";
import { diffInPlace, diffPixels } from "@ovr/diff-analysis/inPlace";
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
  /** Image pixels per CSS pixel of each screenshot, which differ after a project changes its deviceScaleFactor. */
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

const rawRgba = async (pipeline: ReturnType<typeof sharp>): Promise<RgbaImage> => {
  const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

const decodePng = (image: Uint8Array) => rawRgba(sharp(image));

const rawPipeline = ({ data, width, height }: RgbaImage) =>
  sharp(data, { raw: { width, height, channels: 4 } });

/** Encodes an overlay, resized to `size` when it was drawn at another scale than its image. */
const encodePng = (image: RgbaImage, size?: { width: number; height: number }) =>
  (size && (size.width !== image.width || size.height !== image.height)
    ? rawPipeline(image).resize(size.width, size.height, { fit: "fill", kernel: "nearest" })
    : rawPipeline(image)
  )
    .png()
    .toBuffer();

// Text renders differently at each scale, so text that didn't change still differs a little
// between screenshots at different scales. Blurred this much, it no longer does, while text that
// changed still does.
const CROSS_SCALE_BLUR_SIGMA = 1.2;

const resized = async (image: RgbaImage, width: number, height: number) =>
  width === image.width && height === image.height
    ? image
    : rawRgba(rawPipeline(image).resize(width, height, { fit: "fill", kernel: "lanczos3" }));

const blurred = (image: RgbaImage) => rawRgba(rawPipeline(image).blur(CROSS_SCALE_BLUR_SIGMA));

/**
 * Both screenshots at the lower of their two scales, so they can be compared
 * pixel by pixel. Screenshots at the same scale are returned as they are.
 *
 * Wherever the two look alike once blurred, the capture takes the baseline's
 * pixels, so differences in how text was drawn at each scale don't count as
 * changes, while real changes keep their exact edges.
 */
// How far around a change the blurred comparison found the capture keeps its own pixels, so the
// sharp comparison counts all of the change, not only its blurred core.
const CHANGE_MARGIN = 2;

/** Grows each marked pixel of a mask into a square `radius` pixels out on every side. */
const dilated = (mask: Uint8Array, width: number, height: number, radius: number) => {
  if (radius <= 0) {
    return mask;
  }
  const rows = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    let last = -Infinity;
    for (let x = 0; x < width + radius; x++) {
      if (x < width && mask[y * width + x]) {
        last = x;
      }
      const at = x - radius;
      if (at >= 0 && at < width && x - last <= 2 * radius) {
        rows[y * width + at] = 1;
      }
    }
  }
  const out = new Uint8Array(mask.length);
  for (let x = 0; x < width; x++) {
    let last = -Infinity;
    for (let y = 0; y < height + radius; y++) {
      if (y < height && rows[y * width + x]) {
        last = y;
      }
      const at = y - radius;
      if (at >= 0 && at < height && y - last <= 2 * radius) {
        out[at * width + x] = 1;
      }
    }
  }
  return out;
};

const atCommonScale = async (
  baseline: RgbaImage,
  capture: RgbaImage,
  baselineScale: number,
  captureScale: number,
): Promise<{ baseline: RgbaImage; capture: RgbaImage }> => {
  if (baselineScale === captureScale) {
    return { baseline, capture };
  }
  const scale = Math.min(baselineScale, captureScale);
  const atScale = (image: RgbaImage, from: number) =>
    resized(
      image,
      Math.round((image.width * scale) / from),
      Math.round((image.height * scale) / from),
    );
  const [scaledBaseline, scaledCapture] = await Promise.all([
    atScale(baseline, baselineScale),
    atScale(capture, captureScale),
  ]);
  const [blurredBaseline, blurredCapture] = await Promise.all([
    blurred(scaledBaseline),
    blurred(scaledCapture),
  ]);
  const blurredDiff = diffPixels(blurredBaseline, blurredCapture);
  const canvasWidth = blurredDiff.width;
  const mask = dilated(blurredDiff.mask, canvasWidth, blurredDiff.height, CHANGE_MARGIN);
  const settled = Uint8Array.from(scaledCapture.data);
  const width = Math.min(scaledBaseline.width, scaledCapture.width);
  const height = Math.min(scaledBaseline.height, scaledCapture.height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y * canvasWidth + x]) {
        const from = (y * scaledBaseline.width + x) * 4;
        settled.set(
          scaledBaseline.data.subarray(from, from + 4),
          (y * scaledCapture.width + x) * 4,
        );
      }
    }
  }
  return { baseline: scaledBaseline, capture: { ...scaledCapture, data: settled } };
};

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
