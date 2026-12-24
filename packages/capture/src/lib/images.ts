import { Piscina } from "piscina";
// Keeps sharp's native library loaded if the compare worker thread restarts.
import "sharp";
import { z } from "zod";

import { layoutPathFor } from "@ovr/diff-analysis/layout";
import { DEFAULT_DIFF_HIGHLIGHT, type DiffHighlight } from "@ovr/storybook-compat/parameters";

import type { CompareImagesResult, CompareImagesTask } from "./compareImagesWorker";
import { readImage } from "./imageCache";

// The worker app bundles this module into dist/index.js, next to dist/compareImagesWorker.js.
const RUNNING_FROM_SOURCE = import.meta.url.endsWith(".ts");
const COMPARE_WORKER_URL = new URL(
  RUNNING_FROM_SOURCE ? "./compareImagesWorker.ts" : "./compareImagesWorker.js",
  import.meta.url,
);

const diffEngine = z
  .enum(["elements", "image"])
  .catch("elements")
  .parse(process.env.OVR_DIFF_ENGINE);

let comparisons: Piscina<CompareImagesTask, CompareImagesResult> | undefined;

const getComparisons = (): Piscina<CompareImagesTask, CompareImagesResult> => {
  comparisons ??= new Piscina({
    filename: COMPARE_WORKER_URL.href,
    // Node's own TypeScript support can't resolve the worker's extensionless imports.
    execArgv: RUNNING_FROM_SOURCE ? [...process.execArgv, "--import", "tsx"] : undefined,
    minThreads: 1,
    maxThreads: 1,
    // "sync" atomics park the thread in Atomics.wait, so its event loop never runs, and zlib
    // releases a closed handle (with the buffer it compressed) only from that loop.
    atomics: "disabled",
  });
  return comparisons;
};

type ImageComparison = {
  pixelDiffCount: number;
  diffPercent: number;
  diffImage: Buffer | null;
  baselineDiffImage: Buffer | null;
  /** Why outlining elements failed, when the screenshots were compared alone instead. */
  elementDiffError?: string;
  cachedImages: number;
  timings: { read: number; compare: number };
};

const toBuffer = (image: Uint8Array | null) =>
  image ? Buffer.from(image.buffer, image.byteOffset, image.byteLength) : null;

const isMissing = (err: unknown) =>
  err instanceof Error && (err.name === "NoSuchKey" || err.name === "NotFound");

type CompareImagesOptions = {
  withDiffImage?: boolean;
  diffHighlight?: DiffHighlight;
  /** Other captures that look exactly like the baseline, newest first, whose layout can stand in for its own. */
  identicalToBaseline?: () => Promise<string[]>;
  /** Each screenshot's deviceScaleFactor. */
  captureScale?: number;
  baselineScale?: number;
};

export const compareImages = async (
  capturePath: string,
  baselinePath: string,
  {
    withDiffImage = false,
    diffHighlight = DEFAULT_DIFF_HIGHLIGHT,
    identicalToBaseline = async () => [],
    captureScale = 1,
    baselineScale = 1,
  }: CompareImagesOptions = {},
): Promise<ImageComparison> => {
  const readStart = performance.now();
  const readLayout = (imagePath: string) =>
    readImage(layoutPathFor(imagePath)).then(
      ({ image }) => image,
      (err: unknown) => (isMissing(err) ? null : Promise.reject(err)),
    );
  const readFirstLayout = async (imagePaths: string[]): Promise<Buffer | null> => {
    const [first, ...rest] = imagePaths;
    return first === undefined ? null : ((await readLayout(first)) ?? readFirstLayout(rest));
  };
  const usesLayouts = withDiffImage && diffHighlight === "smart" && diffEngine === "elements";
  const [capture, baseline, captureLayout, baselineLayout] = await Promise.all([
    readImage(capturePath),
    readImage(baselinePath),
    usesLayouts ? readLayout(capturePath) : null,
    usesLayouts
      ? readLayout(baselinePath).then(
          async (layout) => layout ?? readFirstLayout(await identicalToBaseline()),
        )
      : null,
  ]);
  const compareStart = performance.now();
  const { pixelDiffCount, diffPercent, diffImage, baselineDiffImage, elementDiffError } =
    await getComparisons().run({
      capture: capture.image,
      baseline: baseline.image,
      captureLayout,
      baselineLayout,
      withDiffImage,
      diffHighlight,
      captureScale,
      baselineScale,
    });

  return {
    pixelDiffCount,
    diffPercent,
    diffImage: toBuffer(diffImage),
    baselineDiffImage: toBuffer(baselineDiffImage),
    elementDiffError,
    cachedImages: Number(capture.cached) + Number(baseline.cached),
    timings: {
      read: Math.round(compareStart - readStart),
      compare: Math.round(performance.now() - compareStart),
    },
  };
};
