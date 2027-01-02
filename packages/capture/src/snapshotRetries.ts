import { isBuildInProgress } from "@ovr/builds/builds";
import { snapshotsRetried } from "@ovr/builds/lib/metrics";
import { withBundleDir } from "@ovr/builds/storybookBundleCache";
import {
  detectCaptureStrategy,
  type CaptureStrategy,
} from "@ovr/capture-browser/captureStrategies";
import { startStaticProxy } from "@ovr/capture-browser/staticProxy";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import type { UnresolvedRetryDbSchema } from "@ovr/db/repository/snapshotRetries";
import type { SnapshotDbSchema, UpdateImageInput } from "@ovr/db/repository/snapshots";
import { enqueueRetriedFinalize } from "@ovr/queue/producer";
import { DEFAULT_DEVICE_SCALE_FACTOR } from "@ovr/storybook-compat/parameters";

import { CAPTURE_JOB_TIMEOUT_MS, withTimeout } from "./lib/captureTimeouts";
import { compareImages } from "./lib/images";
import {
  captureSnapshotOnPage,
  findSnapshot,
  launchCapturePage,
  ShutdownInterruptError,
  storeScreenshot,
  toImageHash,
  toSnapshotImagePath,
  type CapturedSnapshot,
  type CapturePage,
} from "./snapshots";

type Build = NonNullable<BuildDbSchema>;

type BaselineDiff = { pixelDiffCount: number; diffPercent: number };

type FlakedRetry = { result: "flaked"; image: UpdateImageInput; diff: BaselineDiff };

type BaselineFlakedRetry = {
  result: "baseline_flaked";
  image: { imagePath: string | null };
  diff: BaselineDiff;
};

type ComparedRetry =
  | FlakedRetry
  | BaselineFlakedRetry
  | { result: "reproduced" | "unstable" | "failed"; image: { imagePath: string | null } };

/** The snapshot may have changed only because its baseline had flaked, and was corrected since. */
const compareWithCorrectedBaseline = async (
  snapshot: SnapshotDbSchema,
  reproduced: ComparedRetry,
): Promise<ComparedRetry> => {
  const baseline = await findSnapshot(snapshot.baselineSnapshotId);
  const baselineRetry = baseline && (await dbClient.snapshotRetries.findBySnapshot(baseline.id));

  if (baselineRetry?.result !== "flaked" || !baseline?.imagePath || !snapshot.imagePath) {
    return reproduced;
  }

  const { pixelDiffCount, diffPercent } = await compareImages(
    snapshot.imagePath,
    baseline.imagePath,
    { captureScale: snapshot.deviceScaleFactor, baselineScale: baseline.deviceScaleFactor },
  );

  if (diffPercent > snapshot.diffThreshold) {
    return reproduced;
  }

  return {
    result: "baseline_flaked",
    image: { imagePath: reproduced.image.imagePath },
    diff: { pixelDiffCount, diffPercent },
  };
};

const compareRetry = async (
  build: Build,
  snapshot: SnapshotDbSchema,
  captured: CapturedSnapshot,
): Promise<ComparedRetry> => {
  const baseline = await findSnapshot(snapshot.baselineSnapshotId);
  const imageHash = toImageHash(captured.screenshot);

  if (captured.renderError || !snapshot.imagePath || !baseline?.imagePath) {
    return { result: "failed", image: { imagePath: null } };
  }

  if (imageHash === snapshot.imageHash) {
    return { result: "reproduced", image: { imagePath: null } };
  }

  // The hash keeps two runs of a stalled job from overwriting each other's image.
  const name = `${snapshot.id}-${snapshot.captureAttempt}-retry-${imageHash}`;
  const imagePath = toSnapshotImagePath(build, name);
  const { imageWidth, imageHeight } = await storeScreenshot(imagePath, captured);

  const firstDiff = await compareImages(imagePath, snapshot.imagePath, {
    captureScale: snapshot.deviceScaleFactor,
    baselineScale: snapshot.deviceScaleFactor,
  });

  if (firstDiff.diffPercent <= snapshot.diffThreshold) {
    return { result: "reproduced", image: { imagePath } };
  }

  const { pixelDiffCount, diffPercent } = await compareImages(imagePath, baseline.imagePath, {
    captureScale: snapshot.deviceScaleFactor,
    baselineScale: baseline.deviceScaleFactor,
  });

  if (diffPercent > snapshot.diffThreshold) {
    return { result: "unstable", image: { imagePath } };
  }

  return {
    result: "flaked",
    image: {
      imagePath,
      imageHash,
      imageWidth,
      imageHeight,
      hasUncaughtPageError: captured.hasUncaughtPageError,
    },
    diff: { pixelDiffCount, diffPercent },
  };
};

const takeRetry = async (
  capturePage: CapturePage,
  strategy: CaptureStrategy,
  build: Build,
  snapshot: SnapshotDbSchema,
  reloadBetweenSnapshots: boolean,
): Promise<ComparedRetry> => {
  const retry = async (reload: boolean) =>
    compareRetry(
      build,
      snapshot,
      await captureSnapshotOnPage(capturePage, strategy, build.id, snapshot, reload),
    );

  const first = await retry(reloadBetweenSnapshots);

  if (first.result === "reproduced") {
    return compareWithCorrectedBaseline(snapshot, first);
  }

  if (first.result !== "flaked") {
    return first;
  }

  // A retry can flake too, so the first image is only replaced when two in a row match the
  // baseline. Without a rendered target, the page reloads before it takes the same one again.
  capturePage.renderedTargetId = null;
  const second = await retry(true);

  return second.result === "flaked" ? second : { result: "unstable", image: first.image };
};

/** Returns false when the build stopped processing or the snapshot was rebuilt in the meantime. */
const resolveRetry = (
  { id, snapshot }: UnresolvedRetryDbSchema,
  compared: ComparedRetry,
): Promise<boolean> =>
  db.transaction(async (tx) => {
    if (!(await dbClient.builds.lockIfInProgress(snapshot.buildId, tx))) {
      return false;
    }

    const diff = await dbClient.diffs.lockBySnapshot(snapshot.id, tx);
    // Someone who voted on the diff saw the first image.
    const isUndecided = diff && !(await dbClient.diffReviews.existsForDiff(diff.id, tx));
    const replacesFirstImage = isUndecided && compared.result === "flaked";

    const resolved = await dbClient.snapshotRetries.resolve(
      id,
      {
        result: compared.result,
        imagePath: replacesFirstImage ? snapshot.imagePath : compared.image.imagePath,
      },
      tx,
    );

    if (resolved && replacesFirstImage) {
      await dbClient.snapshots.updateImage(snapshot.id, compared.image, tx);
    }

    if (resolved && isUndecided && "diff" in compared) {
      await dbClient.diffs.updateResult(
        diff.id,
        {
          ...compared.diff,
          processingStatus: "success",
          reviewStatus: "unchanged",
          diffImagePath: null,
          baselineDiffImagePath: null,
        },
        tx,
      );
    }

    return resolved !== undefined;
  });

const retrySnapshot = async (
  capturePage: CapturePage,
  strategy: CaptureStrategy,
  build: Build,
  retry: UnresolvedRetryDbSchema,
  reloadBetweenSnapshots: boolean,
): Promise<void> => {
  const compared = await takeRetry(
    capturePage,
    strategy,
    build,
    retry.snapshot,
    reloadBetweenSnapshots,
  );

  if (await resolveRetry(retry, compared)) {
    snapshotsRetried.add(1, { result: compared.result });
  }
};

export const failRetries = async (ids: string[]): Promise<void> => {
  const failed = await dbClient.snapshotRetries.failUnresolved(ids);
  snapshotsRetried.add(failed.length, { result: "failed" });
};

type RetryBuildGroupOptions = {
  shutdownSignal?: AbortSignal;
  externalRequestAllowlist?: string[] | null;
  deviceScaleFactor?: number;
};

/** Throws when a retry fails, so the job takes the rest of the group in another browser. */
export const retryBuildGroup = async (
  buildId: string,
  browser: string,
  retryIds: string[],
  {
    shutdownSignal,
    externalRequestAllowlist = null,
    deviceScaleFactor = DEFAULT_DEVICE_SCALE_FACTOR,
  }: RetryBuildGroupOptions = {},
): Promise<void> => {
  const build = await dbClient.builds.findById(buildId);
  const retries = await dbClient.snapshotRetries.findUnresolved(retryIds);

  if (!build || !isBuildInProgress(build) || retries.length === 0) {
    return;
  }

  const project = await dbClient.projects.findById(build.projectId);
  const reloadBetweenSnapshots = project?.reloadBetweenSnapshots ?? true;

  await withTimeout(
    (signal) =>
      withBundleDir(build.id, build.artifactPath, async (bundleDir) => {
        const strategy = await detectCaptureStrategy(bundleDir);
        const proxy = await startStaticProxy(bundleDir);
        const capturePage = await launchCapturePage(
          buildId,
          browser,
          proxy,
          strategy,
          externalRequestAllowlist,
          deviceScaleFactor,
          retries[0]!.snapshot.reducedMotion,
        ).catch((error: unknown) => {
          proxy.close();
          throw error;
        });
        const closeOnTimeout = () => void capturePage.close();
        signal.addEventListener("abort", closeOnTimeout, { once: true });

        try {
          for (const retry of retries) {
            if (shutdownSignal?.aborted) {
              throw new ShutdownInterruptError(
                `Retries interrupted by worker shutdown: ${buildId}`,
              );
            }

            const current = await dbClient.builds.findById(buildId);
            if (signal.aborted || !current || !isBuildInProgress(current)) {
              return;
            }

            await retrySnapshot(capturePage, strategy, build, retry, reloadBetweenSnapshots).catch(
              async (error: unknown) => {
                if (!shutdownSignal?.aborted) {
                  await failRetries([retry.id]);
                }
                throw error;
              },
            );
          }
        } finally {
          signal.removeEventListener("abort", closeOnTimeout);
          await capturePage.close();
          proxy.close();
        }
      }),
    CAPTURE_JOB_TIMEOUT_MS * retries.length,
  );
};

export const finalizeRetriedBuild = async (buildId: string): Promise<void> => {
  const build = await dbClient.builds.findById(buildId);
  if (!build || !isBuildInProgress(build)) {
    return;
  }

  const unresolved = await dbClient.snapshotRetries.findUnresolvedByBuild(buildId);
  if (unresolved.length === 0) {
    await enqueueRetriedFinalize({ buildId });
  }
};
