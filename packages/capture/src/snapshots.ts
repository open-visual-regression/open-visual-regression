import { createHash } from "node:crypto";

import { chromium, firefox, webkit, type Page, type ViewportSize } from "playwright";
import sharp from "sharp";

import { publishStatus } from "@ovr/builds/builds";
import { isFlakyDetectionEnabled } from "@ovr/builds/flakiness";
import { buildCaptureWait, toBuildSize } from "@ovr/builds/lib/metrics";
import { isComparedWithParent } from "@ovr/builds/stackedBuilds";
import { withBundleDir } from "@ovr/builds/storybookBundleCache";
import { launchBrowser, newPage } from "@ovr/capture-browser/browser";
import {
  detectCaptureStrategy,
  type CaptureStrategy,
  type RenderFailure,
} from "@ovr/capture-browser/captureStrategies";
import { collectLayout } from "@ovr/capture-browser/layout";
import {
  blockExternalRequests,
  bootTargetPage,
  CHROMIUM_COLLECT_GARBAGE_ARG,
  disableLazyLoading,
  emulateReducedMotion,
  forgetEarlierImages,
  getCaptureViewport,
  takeStableScreenshot,
  toLogMessage,
  trackBlockedHosts,
  trackPageLogs,
  type BlockedHosts,
  type PageLog,
  type PageLogs,
} from "@ovr/capture-browser/page";
import {
  settlePage,
  trackNetworkActivity,
  type NetworkActivity,
} from "@ovr/capture-browser/settle";
import { startStaticProxy, type StaticProxy } from "@ovr/capture-browser/staticProxy";
import { RENDER_TIMEOUT_MS, SETTLE_TIMEOUT_MS } from "@ovr/capture-browser/timeouts";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import type { ProjectDbSchema } from "@ovr/db/repository/projects";
import type { SnapshotDbSchema } from "@ovr/db/repository/snapshots";
import type { BuildProcessingStatus, DiffHighlight } from "@ovr/db/schema";
import { encodeLayout, layoutPathFor, type Layout } from "@ovr/diff-analysis/layout";
import { createLogger } from "@ovr/logger";
import { enqueueDiff, enqueueFinalize } from "@ovr/queue/producer";
import {
  findComparisonBase,
  findComparisonBaseline,
  findRecapturedSnapshot,
  promoteBaseline,
} from "@ovr/reviews/baselines";
import { storage } from "@ovr/storage";
import {
  DEFAULT_DEVICE_SCALE_FACTOR,
  DEFAULT_DIFF_HIGHLIGHT,
} from "@ovr/storybook-compat/parameters";

import {
  CAPTURE_JOB_TIMEOUT_MS,
  LAYOUT_TIMEOUT_MS,
  requestTimeoutMs,
  SNAPSHOT_CAPTURE_TIMEOUT_MS,
  TimeoutError,
  withTimeout,
} from "./lib/captureTimeouts";
import { cacheImage } from "./lib/imageCache";
import { compareImages } from "./lib/images";
import {
  browserRelaunches,
  capturePageBootDuration,
  diffsCompared,
  requestsAbandoned,
  snapshotCaptureDuration,
  snapshotCapturePhaseDuration,
  snapshotsCaptured,
  snapshotsSettled,
  type CapturePhase,
  type DiffResult,
} from "./lib/metrics";
import { createUploadQueue } from "./lib/uploadQueue";

const logger = createLogger("capture");

const MAX_PENDING_UPLOADS = 2;

// Render errors carry the target author's text, which can run to whole stack traces.
const MAX_LOGGED_RENDER_ERROR_LENGTH = 500;

const truncate = (text: string, maxLength: number): string =>
  text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;

const TERMINAL_BUILD_STATUSES = new Set<BuildProcessingStatus>(["error", "canceled"]);

const isTerminalBuild = (build: Pick<NonNullable<BuildDbSchema>, "processingStatus">): boolean =>
  TERMINAL_BUILD_STATUSES.has(build.processingStatus);

type CaptureTimings = Record<CapturePhase, number>;

type SnapshotLogContext = {
  buildId: string;
  snapshotId: string;
  captureAttempt: number;
  storyId: string;
  viewportWidth: number;
  viewportHeight: number;
  fullPage: boolean;
};

export class ShutdownInterruptError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShutdownInterruptError";
  }
}

class CapturePhaseError extends Error {
  constructor(
    readonly phase: CapturePhase,
    readonly durationMs: number,
    cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : String(cause), { cause });
    this.name = "CapturePhaseError";
  }
}

type PagePhase = "viewport" | Exclude<CapturePhase, "upload">;

class SnapshotTimeoutError extends Error {
  constructor(
    readonly phase: PagePhase,
    timeoutMs: number,
  ) {
    super(`Snapshot capture timed out after ${timeoutMs}ms during ${phase}`);
    this.name = "SnapshotTimeoutError";
  }
}

const runPhase = async <T>(phase: CapturePhase, run: () => Promise<T>): Promise<[T, number]> => {
  const start = performance.now();
  try {
    const result = await run();
    return [result, Math.round(performance.now() - start)];
  } catch (cause) {
    throw new CapturePhaseError(phase, Math.round(performance.now() - start), cause);
  }
};

// Settles once the work does or the deadline passes. Work still running on a stuck page only
// settles when its browser closes, so its result is dropped.
const withDeadline = async <T>(
  work: Promise<T>,
  timeoutMs: number,
  onTimeout: () => Error,
): Promise<T> => {
  let deadlineHandle: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    deadlineHandle = setTimeout(() => reject(onTimeout()), timeoutMs);
  });
  work.catch(() => undefined);

  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(deadlineHandle);
  }
};

const BROWSER_LAUNCHERS = { chromium, firefox, webkit };

const getBrowserLauncher = (browser: string) => {
  const launcher = BROWSER_LAUNCHERS[browser as keyof typeof BROWSER_LAUNCHERS];
  if (!launcher) {
    throw new Error(`Unsupported browser: ${browser}`);
  }
  return launcher;
};

export type CapturePage = {
  page: Page;
  origin: string;
  // The viewport Storybook loaded at, while no story has rendered on the page yet.
  freshViewport: ViewportSize | null;
  renderedTargetId: string | null;
  // The value the current document loaded with, or null while unknown after a failed boot.
  reducedMotion: boolean | null;
  pageLogs: PageLogs;
  networkActivity: NetworkActivity;
  blockedHosts: BlockedHosts;
  close: () => Promise<void>;
};

export const launchCapturePage = async (
  buildId: string,
  browserName: string,
  proxy: StaticProxy,
  strategy: CaptureStrategy,
  externalRequestAllowlist: string[] | null,
  deviceScaleFactor: number,
  reducedMotion: boolean,
): Promise<CapturePage> => {
  const managedBrowser = await launchBrowser(
    getBrowserLauncher(browserName),
    browserName === "chromium"
      ? { args: ["--disable-dev-shm-usage", CHROMIUM_COLLECT_GARBAGE_ARG] }
      : {},
  );
  const { browser } = managedBrowser;

  let closeRequested = false;
  let closing: Promise<void> | undefined;
  const closeBrowser = () =>
    (closing ??= (async () => {
      closeRequested = true;
      const timedOutSteps = await managedBrowser.close();
      if (timedOutSteps.length > 0) {
        logger.error(
          { buildId, browser: browserName, timedOutSteps },
          timedOutSteps.includes("kill")
            ? "capture browser did not close in time and its processes survived a kill"
            : "capture browser did not close in time and was killed",
        );
      }
    })());

  browser.on("disconnected", () => {
    if (closeRequested) {
      return;
    }
    logger.error({ buildId, browser: browserName }, "capture browser disconnected unexpectedly");
  });

  const bootStart = performance.now();
  let page: Page;
  let blockedHosts: BlockedHosts;
  let pageLogs: PageLogs;
  let networkActivity: NetworkActivity;

  try {
    const context = await browser.newContext({
      deviceScaleFactor,
      reducedMotion: reducedMotion ? "reduce" : "no-preference",
      ...blockExternalRequests(browser, proxy.origin, externalRequestAllowlist),
    });
    page = await newPage(context);
    blockedHosts = trackBlockedHosts(page, proxy.origin, externalRequestAllowlist);
    page.on("crash", () => {
      logger.error({ buildId, browser: browserName }, "capture page crashed");
    });

    await disableLazyLoading(page);

    pageLogs = trackPageLogs(page);
    networkActivity = trackNetworkActivity(page, requestTimeoutMs());

    await bootTargetPage(page, proxy.origin, strategy);
  } catch (error) {
    await closeBrowser();
    throw error;
  }
  const bootMs = performance.now() - bootStart;
  logger.info({ buildId, browser: browserName, bootMs: Math.round(bootMs) }, "capture page booted");
  capturePageBootDuration.record(bootMs / 1000, { browser: browserName });

  return {
    page,
    origin: proxy.origin,
    freshViewport: page.viewportSize(),
    renderedTargetId: null,
    reducedMotion,
    pageLogs,
    networkActivity,
    blockedHosts,
    close: async () => {
      networkActivity.dispose();
      blockedHosts.dispose();
      pageLogs.dispose();
      await closeBrowser();
    },
  };
};

// Boots a page with the value the next snapshot needs, so it doesn't load Storybook twice.
const findReducedMotion = async (snapshotId: string | undefined): Promise<boolean> =>
  (snapshotId && (await dbClient.snapshots.findById(snapshotId))?.reducedMotion) || false;

const clearStoredState = async (page: Page): Promise<void> => {
  await page.context().clearCookies();
  await page
    .evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    })
    // A page that never loaded Storybook has no storage to clear.
    .catch(() => undefined);
};

// A reload keeps cookies and web storage, so they're cleared first, and earlier images, so
// they're dropped after.
const reloadTargetPage = async (
  page: Page,
  origin: string,
  strategy: CaptureStrategy,
): Promise<void> => {
  await clearStoredState(page);
  await bootTargetPage(page, origin, strategy);
  await forgetEarlierImages(page).catch((err: unknown) => {
    logger.warn({ err }, "failed to drop images an earlier story loaded");
  });
};

export type CapturedSnapshot = {
  snapshotId: string;
  browser: string;
  screenshot: Buffer;
  layout: Layout | null;
  logs: PageLog[];
  renderError: RenderFailure | null;
  hasUncaughtPageError: boolean;
  bootMs: number;
  renderMs: number;
  settleMs: number;
  waitMs: number;
  screenshotMs: number;
  startedAt: number;
  context: SnapshotLogContext;
};

/** Returns undefined when the snapshot doesn't need to be captured. */
const startSnapshot = async (
  build: NonNullable<BuildDbSchema>,
  snapshotId: string,
  queuedAt: number | undefined,
): Promise<SnapshotDbSchema | undefined> => {
  const snapshot = await dbClient.snapshots.findById(snapshotId);
  if (!snapshot) {
    throw new Error(`Snapshot not found: ${snapshotId}`);
  }

  if (snapshot.status === "canceled") {
    return undefined;
  }

  const currentBuild = await dbClient.builds.findById(build.id);
  if (!currentBuild || isTerminalBuild(currentBuild)) {
    return undefined;
  }

  if (snapshot.status === "success" || snapshot.status === "error") {
    await enqueueSnapshotDiff(snapshotId);
    return undefined;
  }

  await dbClient.snapshots.updateStatus(snapshotId, "processing");

  if (
    currentBuild.processingStatus === "queued" &&
    (await dbClient.builds.startProcessing(build.id))
  ) {
    if (queuedAt !== undefined) {
      const snapshots = await dbClient.snapshots.countToCapture(build.id);
      buildCaptureWait.record((Date.now() - queuedAt) / 1000, { size: toBuildSize(snapshots) });
    }
    await publishStatus(build.id);
  }

  return snapshot;
};

export const captureSnapshotOnPage = async (
  capturePage: CapturePage,
  strategy: CaptureStrategy,
  buildId: string,
  snapshot: SnapshotDbSchema,
  reloadBetweenSnapshots: boolean,
): Promise<CapturedSnapshot> => {
  const { page, pageLogs, networkActivity, blockedHosts } = capturePage;
  const { fullPage, width, height } = getCaptureViewport(
    snapshot.viewportWidth,
    snapshot.viewportHeight,
  );

  const startedAt = performance.now();
  const context: SnapshotLogContext = {
    buildId,
    snapshotId: snapshot.id,
    captureAttempt: snapshot.captureAttempt,
    storyId: snapshot.targetId,
    viewportWidth: snapshot.viewportWidth,
    viewportHeight: snapshot.viewportHeight,
    fullPage,
  };

  let currentPhase: PagePhase = "viewport";
  const runPagePhase = <T>(phase: Exclude<PagePhase, "viewport">, run: () => Promise<T>) => {
    currentPhase = phase;
    return runPhase(phase, run);
  };

  const capture = async (): Promise<CapturedSnapshot> => {
    // Reload so no target sees state an earlier one left behind, unless the project turned it off.
    // A target must see its reducedMotion from the first frame, so a change always reloads.
    await page.setViewportSize({ width, height });
    const fresh = capturePage.freshViewport;
    const bootedAtViewport = fresh?.width === width && fresh.height === height;
    const sameTarget = capturePage.renderedTargetId === snapshot.targetId;
    const reducedMotionChanged = capturePage.reducedMotion !== snapshot.reducedMotion;
    const reload =
      reducedMotionChanged || (reloadBetweenSnapshots && !bootedAtViewport && !sameTarget);
    capturePage.freshViewport = null;
    capturePage.renderedTargetId = snapshot.targetId;
    if (reloadBetweenSnapshots && sameTarget && !reload) {
      await clearStoredState(page);
    }
    const [, bootMs] = reload
      ? await runPagePhase("boot", async () => {
          capturePage.reducedMotion = null;
          await emulateReducedMotion(page, snapshot.reducedMotion);
          await reloadTargetPage(page, capturePage.origin, strategy);
        })
      : ([undefined, 0] as const);
    capturePage.reducedMotion = snapshot.reducedMotion;
    if (reload) {
      capturePageBootDuration.record(bootMs / 1000, { browser: snapshot.browser });
    }

    const [renderResult, renderMs] = await runPagePhase("render", () =>
      page.evaluate(strategy.waitForTargetPlayed, {
        targetId: snapshot.targetId,
        timeoutMs: RENDER_TIMEOUT_MS,
      }),
    );

    const renderError = renderResult.ok
      ? null
      : { ...renderResult.error, message: toLogMessage(renderResult.error.message) };

    const [settled, settleMs] = renderResult.ok
      ? await runPagePhase("settle", () => settlePage(page, networkActivity, SETTLE_TIMEOUT_MS))
      : ([false, 0] as const);

    if (renderResult.ok) {
      snapshotsSettled.add(1, { outcome: settled ? "quiet" : "timed_out" });
    }

    if (renderResult.ok && !settled) {
      logger.warn(context, "snapshot still had pending work when its settle budget ran out");
    }

    const [, waitMs] =
      renderResult.ok && snapshot.waitForTimeout > 0
        ? await runPagePhase("wait", () => page.waitForTimeout(snapshot.waitForTimeout))
        : ([undefined, 0] as const);

    const [{ image: screenshot, stable }, screenshotMs] = await runPagePhase("screenshot", () =>
      takeStableScreenshot(page, networkActivity, fullPage, snapshot.screenshotStability),
    );

    const layout = await withDeadline(
      collectLayout(page, { fullPage }),
      LAYOUT_TIMEOUT_MS,
      () => new TimeoutError(`recording the page layout took over ${LAYOUT_TIMEOUT_MS}ms`),
    ).catch((err: unknown) => {
      logger.warn({ ...context, err }, "failed to record the page layout");
      return null;
    });

    const { logs, dropped, hasPageError } = pageLogs.take();

    if (dropped > 0) {
      logs.push({
        level: "warning",
        message: `The page logged too much, so ${dropped} more logs were dropped.`,
      });
    }

    if (renderError) {
      logs.push({ level: "error", message: renderError.message });
    }

    if (renderResult.ok && !settled && snapshot.waitForTimeout === 0) {
      logs.push({
        level: "warning",
        message:
          "The page was still loading or changing, so the screenshot may be missing part of it.",
      });
    }

    if (!stable) {
      logs.push({
        level: "warning",
        message:
          "The screenshot kept changing, so it may differ between builds. Stop the animation in this story or set screenshotStability to off.",
      });
    }

    const blocked = blockedHosts.take();
    if (blocked.length > 0) {
      logs.push({
        level: "warning",
        message: `Blocked requests to ${blocked.join(", ")}. Add them to blockExternalRequests.allow to load them.`,
      });
    }

    const abandoned = networkActivity.abandoned.take();
    if (abandoned.length > 0) {
      requestsAbandoned.add(abandoned.length, {});
      logs.push({
        level: "warning",
        message: `Requests to ${abandoned.join(", ")} never finished, so the screenshot may be missing them.`,
      });
    }

    return {
      snapshotId: snapshot.id,
      browser: snapshot.browser,
      screenshot,
      layout,
      logs,
      bootMs,
      renderError,
      hasUncaughtPageError: hasPageError,
      renderMs,
      settleMs,
      waitMs,
      screenshotMs,
      startedAt,
      context,
    };
  };

  const timeoutMs = SNAPSHOT_CAPTURE_TIMEOUT_MS + snapshot.waitForTimeout;

  try {
    return await withDeadline(
      capture(),
      timeoutMs,
      () => new SnapshotTimeoutError(currentPhase, timeoutMs),
    );
  } catch (error) {
    const failedPhase =
      error instanceof CapturePhaseError || error instanceof SnapshotTimeoutError
        ? error.phase
        : undefined;
    const failedPhaseMs = error instanceof CapturePhaseError ? error.durationMs : undefined;
    const cause = error instanceof CapturePhaseError ? error.cause : error;
    logger.error(
      {
        ...context,
        failedPhase,
        failedPhaseMs,
        totalMs: Math.round(performance.now() - startedAt),
        err: cause,
      },
      "snapshot capture failed",
    );
    throw cause;
  }
};

export const toSnapshotImagePath = (
  build: Pick<NonNullable<BuildDbSchema>, "id" | "projectId">,
  name: string,
): string => `${build.projectId}/builds/${build.id}/snapshots/${name}.png`;

export const toImageHash = (image: Buffer): string =>
  createHash("sha256").update(image).digest("hex");

export const storeScreenshot = async (
  imagePath: string,
  captured: Pick<CapturedSnapshot, "screenshot" | "layout">,
) => {
  const layout = captured.layout ? encodeLayout(captured.layout) : null;
  const [, uploadMs] = await runPhase("upload", () =>
    Promise.all([
      storage.uploadFile(imagePath, captured.screenshot, "image/png"),
      layout && storage.uploadFile(layoutPathFor(imagePath), layout, "application/gzip"),
    ]),
  );
  await cacheImage(imagePath, captured.screenshot);
  if (layout) {
    await cacheImage(layoutPathFor(imagePath), layout);
  }

  const { width: imageWidth, height: imageHeight } = await sharp(captured.screenshot).metadata();

  return { uploadMs, imageWidth, imageHeight };
};

type PersistOutcome = "stored" | "errored" | "interrupted";

const persistCapturedSnapshot = async (
  build: NonNullable<BuildDbSchema>,
  captured: CapturedSnapshot,
  shutdownSignal: AbortSignal | undefined,
): Promise<PersistOutcome> => {
  const { snapshotId, renderError, hasUncaughtPageError, context, startedAt } = captured;
  const imagePath = toSnapshotImagePath(build, `${snapshotId}-${context.captureAttempt}`);

  try {
    const { uploadMs, imageWidth, imageHeight } = await storeScreenshot(imagePath, captured);
    const stored = await db.transaction(async (tx) => {
      if (captured.logs.length > 0) {
        await dbClient.snapshotLogs.createMany({
          values: captured.logs.map((log) => ({
            snapshotId,
            level: log.level,
            message: log.message,
          })),
          tx,
        });
      }

      return dbClient.snapshots.updateCaptureResult(snapshotId, {
        status: "success",
        imagePath,
        imageHash: toImageHash(captured.screenshot),
        imageWidth,
        imageHeight,
        hasRenderError: renderError !== null,
        hasUncaughtPageError,
        errorMessage: renderError?.message ?? null,
        captureDurationMs:
          captured.renderMs + captured.settleMs + captured.waitMs + captured.screenshotMs,
        tx,
      });
    });

    const timings: CaptureTimings = {
      boot: captured.bootMs,
      render: captured.renderMs,
      settle: captured.settleMs,
      wait: captured.waitMs,
      screenshot: captured.screenshotMs,
      upload: uploadMs,
    };
    const totalMs = performance.now() - startedAt;
    // A failing target is the target author's problem, not the worker's, so it stays below error.
    // A timeout could be either, so it is raised to warn where it shows next to worker trouble.
    const level = renderError?.kind === "timeout" ? "warn" : "info";
    logger[level](
      {
        ...context,
        timings,
        totalMs: Math.round(totalMs),
        hasRenderError: renderError !== null,
        renderError: renderError && {
          kind: renderError.kind,
          message: truncate(renderError.message, MAX_LOGGED_RENDER_ERROR_LENGTH),
        },
      },
      "snapshot captured",
    );
    snapshotsCaptured.add(1, {
      browser: captured.browser,
      outcome: renderError ? "render_error" : "success",
    });
    snapshotCaptureDuration.record(totalMs / 1000, { browser: captured.browser });
    for (const [phase, ms] of Object.entries(timings) as [CapturePhase, number][]) {
      snapshotCapturePhaseDuration.record(ms / 1000, { browser: captured.browser, phase });
    }

    if (stored) {
      await enqueueSnapshotDiff(snapshotId);
    }

    return "stored";
  } catch (error) {
    const failedPhase = error instanceof CapturePhaseError ? error.phase : undefined;
    const failedPhaseMs = error instanceof CapturePhaseError ? error.durationMs : undefined;
    const cause = error instanceof CapturePhaseError ? error.cause : error;
    logger.error(
      {
        ...context,
        failedPhase,
        failedPhaseMs,
        totalMs: Math.round(performance.now() - startedAt),
        err: cause,
      },
      "snapshot capture failed",
    );

    if (shutdownSignal?.aborted) {
      logger.warn(context, "upload interrupted by shutdown, leaving the snapshot for a retry");
      return "interrupted";
    }

    await markSnapshotErrored(snapshotId, cause);
    return "errored";
  }
};

export const markSnapshotErrored = async (snapshotId: string, error: unknown): Promise<void> => {
  const snapshot = await dbClient.snapshots.findById(snapshotId);
  if (snapshot?.status === "canceled") {
    return;
  }

  const reason = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  const message = reason instanceof Error ? reason.message : String(reason);
  await dbClient.snapshotLogs.createMany({ values: [{ snapshotId, level: "error", message }] });
  await dbClient.snapshots.markErrored(snapshotId, message);
  if (snapshot) {
    snapshotsCaptured.add(1, { browser: snapshot.browser, outcome: "error" });
  }
  await enqueueSnapshotDiff(snapshotId);
};

type CaptureBuildGroupOptions = {
  shutdownSignal?: AbortSignal;
  externalRequestAllowlist?: string[] | null;
  deviceScaleFactor?: number;
  queuedAt?: number;
};

export const captureBuildGroup = async (
  buildId: string,
  browser: string,
  snapshotIds: string[],
  {
    shutdownSignal,
    externalRequestAllowlist = null,
    deviceScaleFactor = DEFAULT_DEVICE_SCALE_FACTOR,
    queuedAt,
  }: CaptureBuildGroupOptions = {},
): Promise<void> => {
  const build = await dbClient.builds.findById(buildId);
  if (!build) {
    throw new Error(`Missing build: ${buildId}`);
  }

  if (isTerminalBuild(build)) {
    logger.info(
      { buildId, browser, snapshotCount: snapshotIds.length, status: build.processingStatus },
      "skipping capture group for a build that already finished",
    );
    return;
  }

  const project = await dbClient.projects.findById(build.projectId);
  const reloadBetweenSnapshots = project?.reloadBetweenSnapshots ?? true;

  await withTimeout(
    (signal) =>
      withBundleDir(build.id, build.artifactPath, async (bundleDir) => {
        const strategy = await detectCaptureStrategy(bundleDir);

        logger.info(
          { buildId, browser, snapshotCount: snapshotIds.length },
          "capture group started",
        );

        const proxy = await startStaticProxy(bundleDir);
        let capturePage: CapturePage;
        try {
          capturePage = await launchCapturePage(
            buildId,
            browser,
            proxy,
            strategy,
            externalRequestAllowlist,
            deviceScaleFactor,
            await findReducedMotion(snapshotIds[0]),
          );
        } catch (error) {
          proxy.close();
          throw error;
        }
        const uploads = createUploadQueue(MAX_PENDING_UPLOADS);
        let uploadInterrupted = false;

        const closeOnTimeout = () => void capturePage.close();
        signal.addEventListener("abort", closeOnTimeout, { once: true });

        try {
          let retriedAfterTimeout: string | undefined;

          for (let index = 0; index < snapshotIds.length; index++) {
            const snapshotId = snapshotIds[index]!;

            if (shutdownSignal?.aborted) {
              throw new ShutdownInterruptError(
                `Capture group interrupted by worker shutdown: ${buildId}`,
              );
            }

            if (signal.aborted) {
              break;
            }

            try {
              const snapshot = await startSnapshot(build, snapshotId, queuedAt);

              if (snapshot) {
                const captured = await captureSnapshotOnPage(
                  capturePage,
                  strategy,
                  buildId,
                  snapshot,
                  reloadBetweenSnapshots,
                );
                await uploads.add(async () => {
                  const outcome = await persistCapturedSnapshot(build, captured, shutdownSignal);
                  uploadInterrupted ||= outcome === "interrupted";
                });
              }
            } catch (error) {
              if (shutdownSignal?.aborted) {
                logger.warn(
                  { buildId, browser, snapshotId, err: error },
                  "capture interrupted by shutdown, leaving the group for a retry",
                );
                throw error;
              }

              // Left for the job's retry.
              if (signal.aborted) {
                break;
              }

              const timedOut = error instanceof SnapshotTimeoutError;
              const retry = timedOut && retriedAfterTimeout !== snapshotId;

              if (!retry) {
                await markSnapshotErrored(snapshotId, error);
              }

              // A page that timed out may still be stuck, so it is never reused.
              if (!timedOut && !capturePage.page.isClosed()) {
                continue;
              }

              logger.error(
                { buildId, browser, snapshotId },
                timedOut
                  ? "snapshot capture timed out, relaunching the capture browser"
                  : "capture browser closed mid-group, relaunching for remaining snapshots",
              );
              browserRelaunches.add(1, { browser, reason: timedOut ? "timeout" : "closed" });
              await capturePage.close();

              try {
                capturePage = await launchCapturePage(
                  buildId,
                  browser,
                  proxy,
                  strategy,
                  externalRequestAllowlist,
                  deviceScaleFactor,
                  await findReducedMotion(snapshotIds[retry ? index : index + 1]),
                );
              } catch (relaunchError) {
                logger.error(
                  { buildId, browser, err: relaunchError },
                  "failed to relaunch capture browser, aborting remaining snapshots",
                );
                for (const remainingId of snapshotIds.slice(retry ? index : index + 1)) {
                  await markSnapshotErrored(remainingId, relaunchError);
                }
                break;
              }

              if (retry) {
                retriedAfterTimeout = snapshotId;
                index--;
              }
            } finally {
              capturePage.pageLogs.take();
              capturePage.blockedHosts.take();
              capturePage.networkActivity.abandoned.take();
            }
          }

          await uploads.drain();

          if (uploadInterrupted) {
            throw new ShutdownInterruptError(
              `Capture group interrupted by worker shutdown: ${buildId}`,
            );
          }
        } finally {
          signal.removeEventListener("abort", closeOnTimeout);
          await capturePage.close();
          proxy.close();
          await uploads.drain().catch(() => undefined);
        }
      }),
    CAPTURE_JOB_TIMEOUT_MS * snapshotIds.length,
  );
};

export const enqueueSnapshotDiff = async (snapshotId: string): Promise<void> => {
  const [created] = await dbClient.diffs.createMany({ values: [{ snapshotId }] });
  const diff = created ?? (await dbClient.diffs.findBySnapshot(snapshotId));

  if (
    diff?.processingStatus === "pending" &&
    !(await dbClient.stackedBuilds.isSnapshotWaiting(snapshotId))
  ) {
    await enqueueDiff({ snapshotId, diffId: diff.id });
  }
};

const diffResult = (
  diff: Awaited<ReturnType<typeof diffAgainstBaselineSnapshot>>,
  changed: boolean,
): DiffResult => {
  if (!diff) {
    return "new";
  }
  return changed ? "changed" : "unchanged";
};

export const findSnapshot = async (snapshotId: string | null | undefined) =>
  snapshotId ? ((await dbClient.snapshots.findById(snapshotId)) ?? null) : null;

type BaselineLookupBuild = { id: string; commitSha: string };

const findBaselineSnapshot = async (
  build: BaselineLookupBuild,
  latestSnapshotId: string | null,
  isMainBranch: boolean,
) => {
  const recaptured = isMainBranch ? await findRecapturedSnapshot(build, latestSnapshotId) : null;

  return recaptured ? findSnapshot(recaptured.baselineSnapshotId) : findSnapshot(latestSnapshotId);
};

const recordMainBaseline = async (
  snapshot: NonNullable<SnapshotDbSchema>,
  build: NonNullable<BuildDbSchema>,
  project: Pick<ProjectDbSchema, "id" | "gitMainBranch">,
) => {
  const baseline = await findComparisonBaseline(
    project.id,
    {
      browser: snapshot.browser,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
    },
    snapshot.targetId,
    await findComparisonBase(build, project),
  );

  if (baseline.source === "expired") {
    logger.warn(
      { snapshotId: snapshot.id, buildId: build.id, baseBuildId: build.baseBuildId },
      "merge-base baseline was purged; comparing against the latest baseline instead",
    );
  }

  // Before the failure check: the snapshot page shows failed snapshots' baselines too.
  const baselineSnapshot = await findBaselineSnapshot(
    build,
    baseline.snapshotId,
    build.branch === project.gitMainBranch,
  );
  await dbClient.snapshots.setBaseline(snapshot.id, baselineSnapshot?.id ?? null);

  return baselineSnapshot;
};

export const diffSnapshot = async (snapshotId: string, diffId: string): Promise<void> => {
  const snapshot = await dbClient.snapshots.findById(snapshotId);
  if (!snapshot) {
    throw new Error(`Snapshot not found: ${snapshotId}`);
  }

  const build = await dbClient.builds.findById(snapshot.buildId);
  if (!build) {
    throw new Error(`Build not found for snapshot: ${snapshotId}`);
  }

  if (snapshot.status === "canceled" || build.processingStatus === "canceled") {
    return;
  }

  if (isTerminalBuild(build)) {
    const diff = await dbClient.diffs.findById(diffId);
    if (diff?.processingStatus === "pending") {
      await dbClient.diffs.updateProcessingStatus(diffId, "error");
      await dbClient.buildSnapshotCounts.refresh(build.id);
    }
    return;
  }

  const project = await dbClient.projects.findById(build.projectId);
  if (!project) {
    throw new Error(`Project not found for build: ${build.id}`);
  }

  const isMainBranch = build.branch === project.gitMainBranch;
  const stackedBuild = await dbClient.stackedBuilds.findByBuild(build.id);
  const baselineSnapshot = isComparedWithParent(stackedBuild)
    ? await findSnapshot(snapshot.baselineSnapshotId)
    : await recordMainBaseline(snapshot, build, project);

  if (snapshot.status === "error" || snapshot.hasRenderError) {
    await dbClient.diffs.updateProcessingStatus(diffId, "error");
    diffsCompared.add(1, { result: snapshot.status === "error" ? "error" : "render_error" });
    await checkAllDoneAndFinalize(build.id);
    return;
  }

  if (!snapshot.imagePath) {
    throw new Error(`Snapshot has no captured image: ${snapshotId}`);
  }

  const diff = await diffAgainstBaselineSnapshot(
    snapshotId,
    snapshot.imagePath,
    snapshot.imageHash,
    snapshot.deviceScaleFactor,
    baselineSnapshot,
    build.projectId,
    snapshot.diffHighlight,
  );

  const [diffImagePath, baselineDiffImagePath] =
    diff?.diffImage && diff.baselineDiffImage && diff.pixelDiffCount
      ? await Promise.all([
          uploadDiffImage(build.projectId, build.id, `${diffId}.png`, diff.diffImage),
          uploadDiffImage(
            build.projectId,
            build.id,
            `${diffId}-baseline.png`,
            diff.baselineDiffImage,
          ),
        ])
      : [undefined, undefined];

  if (isMainBranch) {
    // No baseline means the target is brand new, not unchanged.
    const changed = !diff || diff.diffPercent > snapshot.diffThreshold;

    await dbClient.diffs.updateResult(diffId, {
      processingStatus: "success",
      reviewStatus: changed ? "auto_approved" : "unchanged",
      ...(diff && { pixelDiffCount: diff.pixelDiffCount, diffPercent: diff.diffPercent }),
      ...(diffImagePath && { diffImagePath }),
      ...(baselineDiffImagePath && { baselineDiffImagePath }),
    });
    diffsCompared.add(1, { result: diffResult(diff, changed) });
    await promoteBaseline(diffId, build.createdBy);
    if (await isFlakyDetectionEnabled()) {
      await assignSnapshotVariant(
        snapshot,
        build.projectId,
        !changed && baselineSnapshot ? baselineSnapshot.variantId : null,
      );
    }
    await checkAllDoneAndFinalize(build.id);
    return;
  }

  if (!diff) {
    await dbClient.diffs.updateResult(diffId, {
      processingStatus: "success",
      reviewStatus: "needs_review",
    });
    diffsCompared.add(1, { result: "new" });
    await checkAllDoneAndFinalize(build.id);
    return;
  }

  const { pixelDiffCount, diffPercent } = diff;

  if (diffPercent === 0 || diffPercent <= snapshot.diffThreshold) {
    await dbClient.diffs.updateResult(diffId, {
      processingStatus: "success",
      reviewStatus: "unchanged",
      pixelDiffCount,
      diffPercent,
      ...(diffImagePath && { diffImagePath }),
      ...(baselineDiffImagePath && { baselineDiffImagePath }),
    });
    diffsCompared.add(1, { result: "unchanged" });
    await checkAllDoneAndFinalize(build.id);
    return;
  }

  await dbClient.diffs.updateResult(diffId, {
    processingStatus: "success",
    reviewStatus: "needs_review",
    ...(diffImagePath && { diffImagePath }),
    ...(baselineDiffImagePath && { baselineDiffImagePath }),
    pixelDiffCount,
    diffPercent,
  });
  diffsCompared.add(1, { result: "changed" });

  await checkAllDoneAndFinalize(build.id);
};

const MAX_VARIANT_CANDIDATES = 5;

/**
 * How many later captures that look exactly like a baseline to try for a
 * layout, when the baseline was captured before OVR recorded layouts.
 */
const MAX_IDENTICAL_CAPTURES = 3;

type VariantKey = Pick<
  SnapshotDbSchema,
  "browser" | "viewportWidth" | "viewportHeight" | "targetId"
> & { projectId: string };

const toVariantKey = (snapshot: SnapshotDbSchema, projectId: string): VariantKey => ({
  projectId,
  browser: snapshot.browser,
  viewportWidth: snapshot.viewportWidth,
  viewportHeight: snapshot.viewportHeight,
  targetId: snapshot.targetId,
});

type VariantCandidate = Awaited<
  ReturnType<typeof dbClient.snapshotVariants.findRecentForKey>
>[number];

const findMatchingCandidate = async (
  snapshot: SnapshotDbSchema,
  candidates: VariantCandidate[],
): Promise<string | null> => {
  const identical = candidates.find(
    ({ imageHash }) => imageHash !== null && imageHash === snapshot.imageHash,
  );
  if (identical) {
    return identical.id;
  }

  for (const candidate of candidates) {
    if (!snapshot.imagePath || !candidate.imagePath) {
      continue;
    }

    const { diffPercent } = await compareImages(snapshot.imagePath, candidate.imagePath, {
      captureScale: snapshot.deviceScaleFactor,
      baselineScale: candidate.deviceScaleFactor,
    });
    if (diffPercent <= snapshot.diffThreshold) {
      return candidate.id;
    }
  }

  return null;
};

const findMatchingVariant = async (
  snapshot: SnapshotDbSchema,
  key: VariantKey,
  baselineVariantId: string | null,
): Promise<string | null> => {
  const candidates = await dbClient.snapshotVariants.findRecentForKey(key, MAX_VARIANT_CANDIDATES);

  if (baselineVariantId && candidates.some(({ id }) => id === baselineVariantId)) {
    return baselineVariantId;
  }

  return findMatchingCandidate(snapshot, candidates);
};

const assignSnapshotVariant = async (
  snapshot: SnapshotDbSchema,
  projectId: string,
  baselineVariantId: string | null,
): Promise<void> => {
  const key = toVariantKey(snapshot, projectId);

  try {
    const matchedVariantId = await findMatchingVariant(snapshot, key, baselineVariantId);

    await db.transaction(async (tx) => {
      const variant = matchedVariantId
        ? await dbClient.snapshotVariants.recordSighting(
            matchedVariantId,
            { snapshotId: snapshot.id, imageHash: snapshot.imageHash },
            tx,
          )
        : await dbClient.snapshotVariants.create(
            { ...key, snapshotId: snapshot.id, imageHash: snapshot.imageHash },
            tx,
          );

      if (variant) {
        await dbClient.snapshots.setVariant(snapshot.id, variant.id, tx);
      }
    });
  } catch (error) {
    logger.warn({ err: error, snapshotId: snapshot.id }, "failed to assign snapshot variant");
  }
};

const uploadDiffImage = async (
  projectId: string,
  buildId: string,
  fileName: string,
  diffImage: Buffer,
): Promise<string> => {
  const diffImagePath = `${projectId}/builds/${buildId}/diffs/${fileName}`;
  await storage.uploadFile(diffImagePath, diffImage, "image/png");
  return diffImagePath;
};

const diffAgainstBaselineSnapshot = async (
  snapshotId: string,
  capturePath: string,
  captureHash: string | null,
  captureScale: number,
  baselineSnapshot: SnapshotDbSchema | null | undefined,
  projectId: string,
  snapshotHighlight: DiffHighlight | null,
) => {
  if (!baselineSnapshot?.imagePath) {
    return null;
  }
  const { imagePath, imageHash } = baselineSnapshot;

  if (captureHash !== null && captureHash === baselineSnapshot.imageHash) {
    return { pixelDiffCount: 0, diffPercent: 0, diffImage: null, baselineDiffImage: null };
  }

  const highlight = snapshotHighlight ?? DEFAULT_DIFF_HIGHLIGHT;
  const {
    pixelDiffCount,
    diffPercent,
    diffImage,
    baselineDiffImage,
    cachedImages,
    timings,
    elementDiffError,
  } = await compareImages(capturePath, imagePath, {
    withDiffImage: true,
    diffHighlight: highlight,
    captureScale,
    baselineScale: baselineSnapshot.deviceScaleFactor,
    identicalToBaseline: async () =>
      imageHash
        ? (
            await dbClient.snapshots.findIdenticalCaptures(
              toVariantKey(baselineSnapshot, projectId),
              { imageHash, imagePath },
              MAX_IDENTICAL_CAPTURES,
            )
          ).flatMap((capture) => (capture.imagePath ? [capture.imagePath] : []))
        : [],
  });
  if (elementDiffError) {
    logger.warn(
      { snapshotId, baselineSnapshotId: baselineSnapshot.id, err: elementDiffError },
      "outlining changed elements failed, so the screenshots were compared alone",
    );
  }
  logger.info(
    { snapshotId, baselineSnapshotId: baselineSnapshot.id, pixelDiffCount, cachedImages, timings },
    "snapshot compared against baseline",
  );
  return { pixelDiffCount, diffPercent, diffImage, baselineDiffImage };
};

export const checkAllDoneAndFinalize = async (buildId: string): Promise<void> => {
  if (await dbClient.diffs.hasAllDoneForBuild(buildId)) {
    await enqueueFinalize({ buildId });
  }
};
