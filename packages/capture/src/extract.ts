import { toCaptureGroups } from "@ovr/builds/lib/captureGroups";
import { withBundleDir } from "@ovr/builds/storybookBundleCache";
import {
  readStoryParameterOverrides,
  resolveTargetDiffHighlight,
  resolveTargetDiffThreshold,
  resolveTargetExternalRequestAllowlist,
  resolveTargetReducedMotion,
  resolveTargetScreenshotStability,
  resolveTargetViewports,
  resolveTargetWaitForTimeout,
  toViewportName,
} from "@ovr/capture-browser/storyViewports";
import type { NamedViewport } from "@ovr/capture-browser/storyViewports";
import { dbClient } from "@ovr/db/client";
import { enqueueCaptureGroups, enqueueFinalize } from "@ovr/queue/producer";
import { findBuildComparisonBaselines, toBaselineKey } from "@ovr/reviews/baselines";
import {
  DEFAULT_DEVICE_SCALE_FACTOR,
  DEFAULT_SCREENSHOT_STABILITY,
  type DiffHighlight,
  type ScreenshotStability,
} from "@ovr/storybook-compat/parameters";
import { assertSupportedStorybookBuild } from "@ovr/storybook-compat/version";

import { snapshotsCreated } from "./lib/metrics";
import { enqueueSnapshotDiff, markSnapshotErrored } from "./snapshots";

type Target = { id: string; title: string; name: string; file?: string };

const resolveDefaultViewport = (viewports: NamedViewport[]): NamedViewport | undefined => {
  const [defaultViewport] = resolveTargetViewports(viewports, undefined);
  return defaultViewport ?? viewports[0];
};

const toUncapturedSnapshot = (
  buildId: string,
  target: Target,
  viewport: NamedViewport | undefined,
  diffThreshold: number,
  status: "queued" | "skipped",
) => {
  const viewportWidth = viewport?.viewportWidth ?? 1280;
  const viewportHeight = viewport?.viewportHeight ?? 0;

  return {
    buildId,
    browser: viewport?.browser ?? "chromium",
    viewportWidth,
    viewportHeight,
    viewportName: toViewportName({ name: viewport?.name, viewportWidth, viewportHeight }),
    targetId: target.id,
    targetTitle: target.title,
    targetName: target.name,
    targetFile: target.file ?? null,
    status,
    diffThreshold,
  };
};

const failUnreadableTargets = async (
  buildId: string,
  failures: Map<string, string>,
): Promise<void> => {
  if (failures.size === 0) {
    return;
  }

  for (const snapshot of await dbClient.snapshots.findByBuild(buildId)) {
    const message = failures.get(snapshot.targetId);
    if (message === undefined) {
      continue;
    }

    if (snapshot.status === "queued") {
      await markSnapshotErrored(snapshot.id, new Error(`Story failed to load: ${message}`));
    }

    if (snapshot.status === "error") {
      await enqueueSnapshotDiff(snapshot.id);
    }
  }
};

export const extractBuild = async (
  buildId: string,
  targets: Target[],
  viewports: NamedViewport[],
  diffThreshold: number,
  unaffectedTargetIds: string[] = [],
  waitForTimeout = 0,
  externalRequestAllowlist: string[] | null = null,
  screenshotStability: ScreenshotStability = DEFAULT_SCREENSHOT_STABILITY,
  deviceScaleFactor = DEFAULT_DEVICE_SCALE_FACTOR,
  reducedMotion = false,
  diffHighlight: DiffHighlight | null = null,
): Promise<void> => {
  const build = await dbClient.builds.findById(buildId);

  if (!build) {
    throw new Error(`Build not found: ${buildId}`);
  }

  const { overrides, failures } = await withBundleDir(
    buildId,
    build.artifactPath,
    async (bundleDir) => {
      await assertSupportedStorybookBuild(bundleDir);

      return readStoryParameterOverrides(
        bundleDir,
        targets.map((target) => target.id),
        {},
        externalRequestAllowlist,
      );
    },
  );

  const stackedBuild = await dbClient.stackedBuilds.findByBuild(buildId);
  const unaffectedSinceParentTargetIds =
    stackedBuild && (await dbClient.stackedBuilds.findUnaffectedSinceParent(buildId));
  const unaffectedSinceParent = new Set(unaffectedSinceParentTargetIds);
  const unaffected = new Set(
    unaffectedTargetIds.filter(
      (targetId) =>
        (!unaffectedSinceParentTargetIds || unaffectedSinceParent.has(targetId)) &&
        !failures.has(targetId),
    ),
  );

  const values = targets.flatMap((target) => {
    const override = overrides.get(target.id);

    if (failures.has(target.id) || override?.skip) {
      return [
        toUncapturedSnapshot(
          buildId,
          target,
          resolveDefaultViewport(viewports),
          diffThreshold,
          failures.has(target.id) ? "queued" : "skipped",
        ),
      ];
    }

    return resolveTargetViewports(viewports, override?.viewports).map((viewport) => {
      const snapshot = {
        buildId,
        browser: viewport.browser,
        viewportWidth: viewport.viewportWidth,
        viewportHeight: viewport.viewportHeight ?? 0,
        viewportName: toViewportName(viewport),
        targetId: target.id,
        targetTitle: target.title,
        targetName: target.name,
        targetFile: target.file ?? null,
        diffThreshold: resolveTargetDiffThreshold(diffThreshold, override),
        diffHighlight: resolveTargetDiffHighlight(diffHighlight, override),
        waitForTimeout: resolveTargetWaitForTimeout(waitForTimeout, override),
        screenshotStability: resolveTargetScreenshotStability(screenshotStability, override),
        reducedMotion: resolveTargetReducedMotion(reducedMotion, override),
        deviceScaleFactor,
        externalRequestAllowlist: resolveTargetExternalRequestAllowlist(
          externalRequestAllowlist,
          override,
        ),
      };
      return { ...snapshot, status: "queued" as const };
    });
  });

  // An unaffected story keeps its baseline instead of being captured, if it has one.
  const baselines = await findBuildComparisonBaselines(
    build,
    values.filter((value) => value.status === "skipped" || unaffected.has(value.targetId)),
  );
  const created = await dbClient.snapshots.createForBuild({
    buildId,
    values: values.map((value) => {
      const baselineSnapshotId = baselines.get(toBaselineKey(value))?.snapshotId ?? null;

      if (value.status === "skipped") {
        return { ...value, baselineSnapshotId };
      }

      if (unaffected.has(value.targetId) && baselineSnapshotId) {
        return { ...value, status: "skipped" as const, baselineSnapshotId };
      }

      return unaffectedSinceParent.has(value.targetId) && !failures.has(value.targetId)
        ? { ...value, queuedReason: "parent_build_pending" as const }
        : value;
    }),
  });
  const readable = created.filter(({ targetId }) => !failures.has(targetId));
  const skipped = readable.filter(({ status }) => status === "skipped").length;
  const pending = readable.filter(({ queuedReason }) => queuedReason !== null).length;
  snapshotsCreated.add(readable.length - skipped - pending, { status: "queued" });
  snapshotsCreated.add(skipped, { status: "skipped" });

  await failUnreadableTargets(buildId, failures);

  const current = await dbClient.builds.findById(buildId);
  if (current?.processingStatus === "canceled") {
    await dbClient.snapshots.markUnfinishedAs(buildId, "canceled");
    return;
  }

  const snapshots = await dbClient.snapshots.findByBuild(buildId);

  if (snapshots.every((snapshot) => snapshot.status === "skipped")) {
    if (snapshots.length === 0 || stackedBuild?.status !== "waiting") {
      await enqueueFinalize({ buildId });
    }
    return;
  }

  await enqueueCaptureGroups(
    buildId,
    toCaptureGroups(
      snapshots.filter(
        ({ status, targetId }) => status === "queued" && !unaffectedSinceParent.has(targetId),
      ),
    ),
  );
};
