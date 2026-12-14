import sharp from "sharp";

import type { RgbaImage } from "@ovr/diff-analysis/image";
import { diffPixels } from "@ovr/diff-analysis/inPlace";

import { rawPipeline, rawRgba } from "./rawImage";

/**
 * Text is drawn a little differently at each scale. Blurred this much, text
 * that didn't change looks alike at two scales, while text that changed doesn't.
 */
const CROSS_SCALE_BLUR_SIGMA = 1.2;

/**
 * How many pixels around each change found in the blurred screenshots the
 * capture keeps its own pixels, so all of the change is counted, not only its
 * blurred core.
 */
const CHANGE_MARGIN = 2;

const resized = async (image: RgbaImage, width: number, height: number) =>
  width === image.width && height === image.height
    ? image
    : rawRgba(rawPipeline(image).resize(width, height, { fit: "fill", kernel: "lanczos3" }));

const blurred = (image: RgbaImage) => rawRgba(rawPipeline(image).blur(CROSS_SCALE_BLUR_SIGMA));

/**
 * Where the capture should take the baseline's pixels: opaque wherever the
 * screenshots look alike once blurred, and transparent on and around changes.
 * It covers the area both screenshots share.
 */
const unchangedAlpha = async (baseline: RgbaImage, capture: RgbaImage) => {
  const [blurredBaseline, blurredCapture] = await Promise.all([
    blurred(baseline),
    blurred(capture),
  ]);
  const { mask, width, height } = diffPixels(blurredBaseline, blurredCapture);
  // sharp's dilate grows dark pixels, so changes are drawn black.
  const grown = await sharp(
    Uint8Array.from(mask, (changed) => (changed ? 0 : 255)),
    {
      raw: { width, height, channels: 1 },
    },
  )
    .dilate(CHANGE_MARGIN)
    .toColourspace("b-w")
    .raw()
    .toBuffer();
  return sharp(grown, { raw: { width, height, channels: 1 } })
    .extract({
      left: 0,
      top: 0,
      width: Math.min(baseline.width, capture.width),
      height: Math.min(baseline.height, capture.height),
    })
    .toColourspace("b-w")
    .raw()
    .toBuffer({ resolveWithObject: true });
};

/**
 * Both screenshots at the lower of their two scales, so they can be compared
 * pixel by pixel. Screenshots at the same scale are returned as they are.
 *
 * Wherever the two look alike once blurred, the capture takes the baseline's
 * pixels, so differences in how text was drawn at each scale don't count as
 * changes, while real changes keep their exact edges.
 */
export const atCommonScale = async (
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
  const { data: alpha, info } = await unchangedAlpha(scaledBaseline, scaledCapture);
  const area = { width: info.width, height: info.height };
  // sharp removes alpha after joining channels, so the baseline's colors are taken first.
  const colors = await rawPipeline(scaledBaseline)
    .extract({ left: 0, top: 0, ...area })
    .removeAlpha()
    .raw()
    .toBuffer();
  const unchanged = await sharp(colors, { raw: { ...area, channels: 3 } })
    .joinChannel(alpha, { raw: { ...area, channels: 1 } })
    .raw()
    .toBuffer();
  const settled = await rawRgba(
    rawPipeline(scaledCapture).composite([
      { input: unchanged, raw: { ...area, channels: 4 }, left: 0, top: 0 },
    ]),
  );
  return { baseline: scaledBaseline, capture: settled };
};
