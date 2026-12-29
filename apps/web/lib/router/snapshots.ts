"use server";

import { ORPCError } from "@orpc/client";

import {
  checkSnapshotsRebuildable,
  checkIsLatestBuild,
  rebuildSnapshots as rebuildSnapshotsService,
  type SnapshotRebuildBlockedReason,
} from "@ovr/builds/builds";
import { dbClient } from "@ovr/db/client";
import { buildWebLinks } from "@ovr/git-status/webLinks";
import { checkSnapshotReviewable } from "@ovr/reviews/reviewable";

import {
  authenticatedMiddleware,
  callerMiddleware,
  optionalOrganizationBuildMiddleware,
  organizationBuildMiddleware,
  organizationSnapshotMiddleware,
  reviewerMiddleware,
} from "./middleware";
import { os } from "./os";
import { getBaselineSnapshot } from "./utils/baselineSnapshot";
import { fillCaptureDurationDays, getFirstCaptureDurationDay } from "./utils/captureDurations";
import { getSnapshotFlagDetails, getSnapshotFlags } from "./utils/snapshotFlags";
import { getSnapshotImageSize } from "./utils/snapshotImageSize";
import { getSnapshotDisplayStatus } from "./utils/snapshotStatus";
import { getSnapshotTimings } from "./utils/snapshotTimings";
import { fillThroughputBuckets, getThroughputBuckets } from "./utils/throughput";

export const getOne = os.snapshots.getOne
  .use(callerMiddleware("builds", "read"))
  .use(organizationSnapshotMiddleware)
  .handler(async ({ context }) => {
    const { snapshot, build, project } = context;

    const [errorLogs, diff, isLatestBuild, flakySnapshot, imageSize, isNew, gitIntegration] =
      await Promise.all([
        dbClient.snapshotLogs.findBySnapshot(snapshot.id),
        dbClient.diffs.findBySnapshot(snapshot.id),
        checkIsLatestBuild(build),
        dbClient.flakySnapshots.find({
          projectId: build.projectId,
          browser: snapshot.browser,
          viewportWidth: snapshot.viewportWidth,
          viewportHeight: snapshot.viewportHeight,
          targetId: snapshot.targetId,
        }),
        getSnapshotImageSize(snapshot),
        dbClient.snapshots.findIsNew(snapshot.id),
        dbClient.gitIntegrations.findByProject(build.projectId),
      ]);
    const [rebuildable, reviewable] = await Promise.all([
      checkSnapshotsRebuildable(build, [{ status: snapshot.status, diff }], { isLatestBuild }),
      checkSnapshotReviewable(build, snapshot, diff, { isLatestBuild }),
    ]);

    const links = gitIntegration
      ? buildWebLinks(gitIntegration.provider, gitIntegration.repoIdentifier)
      : null;

    return {
      snapshot: {
        id: snapshot.id,
        buildId: snapshot.buildId,
        project: { id: project.id, name: project.name },
        targetId: snapshot.targetId,
        targetName: snapshot.targetName,
        targetTitle: snapshot.targetTitle,
        fileUrl: snapshot.targetFile
          ? (links?.fileUrl(build.commitSha, snapshot.targetFile) ?? null)
          : null,
        imagePath: snapshot.imagePath,
        browser: snapshot.browser,
        viewportWidth: snapshot.viewportWidth,
        viewportHeight: snapshot.viewportHeight === 0 ? null : snapshot.viewportHeight,
        viewportName: snapshot.viewportName,
        deviceScaleFactor: snapshot.deviceScaleFactor,
        ...imageSize,
        status: getSnapshotDisplayStatus(snapshot, diff),
        hasUncaughtPageError: snapshot.hasUncaughtPageError,
        isFlaky: flakySnapshot !== undefined,
        isNew,
        flags: getSnapshotFlagDetails({
          flakySnapshot,
          hasUncaughtPageError: snapshot.hasUncaughtPageError,
        }),
        errorMessage: snapshot.errorMessage,
        isRebuildable: rebuildable.status === "ok",
        isReviewable: reviewable.status === "ok",
        errorLogs: errorLogs.map((log) => ({
          id: log.id,
          level: log.level,
          message: log.message,
          timestamp: log.timestamp,
        })),
        ...getSnapshotTimings(snapshot),
        captureDurationMs: snapshot.captureDurationMs,
      },
    };
  })
  .actionable();

export const getBaseline = os.snapshots.getBaseline
  .use(callerMiddleware("builds", "read"))
  .use(organizationSnapshotMiddleware)
  .handler(async ({ context }) => ({
    baseline: await getBaselineSnapshot(context.snapshot, context.build, context.project),
  }))
  .actionable();

type ListedSnapshotRow = Awaited<ReturnType<typeof dbClient.snapshots.list>>["snapshots"][number];

const toListedSnapshot = (row: ListedSnapshotRow) => ({
  id: row.id,
  buildId: row.buildId,
  project: { id: row.projectId, name: row.projectName },
  targetId: row.targetId,
  targetTitle: row.targetTitle,
  targetName: row.targetName,
  status: row.status,
  imagePath: row.imagePath,
  baselineImagePath: row.baselineImagePath,
  diffId: row.diffId,
  diffImagePath: row.diffImagePath,
  baselineDiffImagePath: row.baselineDiffImagePath,
  diffPercent: row.diffPercent,
  browser: row.browser,
  viewportWidth: row.viewportWidth,
  viewportHeight: row.viewportHeight === 0 ? null : row.viewportHeight,
  viewportName: row.viewportName,
  hasUncaughtPageError: row.hasUncaughtPageError,
  isFlaky: row.isFlaky,
  flags: getSnapshotFlags(row),
  processingMs: getSnapshotTimings(row).processingMs,
  captureDurationMs: row.captureDurationMs,
});

export const list = os.snapshots.list
  .use(callerMiddleware("builds", "read"))
  .use(optionalOrganizationBuildMiddleware)
  .handler(async ({ input, context }) => {
    const { sort, sortDirection, limit, cursor, ...rest } = input;
    const filters = {
      ...rest,
      organizationId: context.organizationId,
      baseline: rest.baseline || !rest.buildId,
    };

    const [{ snapshots: rows, nextCursor }, total] = await Promise.all([
      dbClient.snapshots.list({ ...filters, sort, sortDirection, limit, cursor }),
      dbClient.snapshots.count(filters),
    ]);

    return {
      snapshots: rows.map(toListedSnapshot),
      total,
      nextCursor,
    };
  })
  .actionable();

export const listFlaky = os.snapshots.listFlaky
  .use(callerMiddleware("builds", "read"))
  .handler(async ({ input, context }) => {
    const filters = { organizationId: context.organizationId, latestFlakyChange: true };

    const [{ snapshots: rows, nextCursor }, total] = await Promise.all([
      dbClient.snapshots.list({ ...filters, sort: "name", ...input }),
      dbClient.snapshots.count(filters),
    ]);

    return { snapshots: rows.map(toListedSnapshot), total, nextCursor };
  })
  .actionable();

const SLOWEST_SNAPSHOT_COUNT = 25;
const RECENT_BUILD_COUNT = 20;

export const listSlowest = os.snapshots.listSlowest
  .use(callerMiddleware("builds", "read"))
  .handler(async ({ context }) => {
    const rows = await dbClient.snapshots.findSlowest({
      organizationId: context.organizationId,
      limit: SLOWEST_SNAPSHOT_COUNT,
      recentBuildLimit: RECENT_BUILD_COUNT,
    });

    return {
      snapshots: rows.map(({ projectId, projectName, ...snapshot }) => ({
        ...snapshot,
        project: { id: projectId, name: projectName },
      })),
    };
  })
  .actionable();

export const getHistory = os.snapshots.getHistory
  .use(callerMiddleware("builds", "read"))
  .use(organizationSnapshotMiddleware)
  .handler(async ({ input, context }) => {
    const { snapshot, build, project } = context;
    const branch = input.branch ?? project.gitMainBranch;

    const historyOptions = {
      projectId: project.id,
      branch,
      browser: snapshot.browser,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      targetId: snapshot.targetId,
      limit: input.limit,
    };
    const anchor = { createdAt: build.createdAt, buildId: build.id };

    const {
      snapshots: rows,
      nextCursor,
      previousCursor,
    } = !input.cursor && input.align === "center"
      ? await dbClient.snapshots.findHistoryAround({ ...historyOptions, anchor })
      : await dbClient.snapshots.findHistory({
          ...historyOptions,
          cursor: input.cursor ?? { ...anchor, direction: "next", inclusive: true },
        });

    return {
      branch,
      snapshots: rows.map(({ hasUncaughtPageError, isNew, ...row }) => ({
        ...row,
        flags: getSnapshotFlags({ isFlaky: false, hasUncaughtPageError, isNew }),
      })),
      nextCursor,
      previousCursor,
    };
  })
  .actionable();

const HISTORY_SNAPSHOT_COUNT = 50;
const HISTORY_BUILD_COUNT = 1000;

export const getStatusHistory = os.snapshots.getStatusHistory
  .use(callerMiddleware("builds", "read"))
  .use(organizationSnapshotMiddleware)
  .handler(async ({ input, context }) => {
    const { snapshot, build, project } = context;

    const historyOptions = {
      projectId: project.id,
      browser: snapshot.browser,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      targetId: snapshot.targetId,
      limit: HISTORY_SNAPSHOT_COUNT,
      buildLimit: HISTORY_BUILD_COUNT,
    };

    const rows =
      input.align === "center"
        ? await dbClient.snapshots.findStatusHistoryAround({
            ...historyOptions,
            anchor: { createdAt: build.createdAt, buildId: build.id },
          })
        : await dbClient.snapshots.findStatusHistory(historyOptions);

    return {
      snapshots: rows
        .map((row) => ({ ...row, isMainBranch: row.branch === project.gitMainBranch }))
        .reverse(),
    };
  })
  .actionable();

export const getDurationHistory = os.snapshots.getDurationHistory
  .use(callerMiddleware("builds", "read"))
  .use(organizationSnapshotMiddleware)
  .handler(async ({ input, context }) => {
    const { snapshot, build, project } = context;

    const historyOptions = {
      projectId: project.id,
      branch: project.gitMainBranch,
      browser: snapshot.browser,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      targetId: snapshot.targetId,
      limit: HISTORY_SNAPSHOT_COUNT,
      buildLimit: HISTORY_BUILD_COUNT,
    };

    if (input.align === "end") {
      const rows = await dbClient.snapshots.findDurationHistory(historyOptions);

      return { snapshots: rows.reverse() };
    }

    const { captureDurationMs, hasRenderError } = snapshot;
    const isOnMainBranch = build.branch === project.gitMainBranch;
    const branchSnapshot =
      isOnMainBranch || captureDurationMs === null || hasRenderError
        ? null
        : {
            id: snapshot.id,
            buildId: build.id,
            buildName: build.name,
            commitSha: build.commitSha,
            createdAt: build.createdAt,
            captureDurationMs,
          };
    const rows = await dbClient.snapshots.findDurationHistoryAround({
      ...historyOptions,
      anchor: { createdAt: build.createdAt, buildId: build.id },
      branchSnapshot,
    });

    return { snapshots: rows.reverse() };
  })
  .actionable();

export const getCounts = os.snapshots.getCounts
  .use(callerMiddleware("builds", "read"))
  .use(organizationBuildMiddleware)
  .handler(async ({ input }) => dbClient.snapshots.getDisplayStatusCounts(input.buildId))
  .actionable();

export const getAdjacent = os.snapshots.getAdjacent
  .use(authenticatedMiddleware)
  .use(optionalOrganizationBuildMiddleware)
  .use(organizationSnapshotMiddleware)
  .handler(async ({ input, context }) => {
    const { snapshotId, ...rest } = input;

    const { prevId, nextId, position, total } = await dbClient.snapshots.findAdjacentIds(
      snapshotId,
      {
        ...rest,
        organizationId: context.organizationId,
        baseline: rest.baseline || !rest.buildId,
      },
    );

    return { prevSnapshotId: prevId, nextSnapshotId: nextId, position, total };
  })
  .actionable();

export const listStatuses = os.snapshots.listStatuses
  .use(authenticatedMiddleware)
  .use(optionalOrganizationBuildMiddleware)
  .handler(async ({ input, context }) => ({
    statuses: await dbClient.snapshots.findStatuses({
      organizationId: context.organizationId,
      buildId: input.buildId,
      baseline: !input.buildId,
    }),
  }))
  .actionable();

export const listBrowsers = os.snapshots.listBrowsers
  .use(authenticatedMiddleware)
  .use(optionalOrganizationBuildMiddleware)
  .handler(async ({ input, context }) => ({
    browsers: await dbClient.snapshots.findBrowsers({
      organizationId: context.organizationId,
      buildId: input.buildId,
      baseline: !input.buildId,
    }),
  }))
  .actionable();

export const listViewports = os.snapshots.listViewports
  .use(authenticatedMiddleware)
  .use(optionalOrganizationBuildMiddleware)
  .handler(async ({ input, context }) => ({
    viewports: await dbClient.snapshots.findViewports({
      organizationId: context.organizationId,
      buildId: input.buildId,
      baseline: !input.buildId,
    }),
  }))
  .actionable();

export const listFlags = os.snapshots.listFlags
  .use(authenticatedMiddleware)
  .use(optionalOrganizationBuildMiddleware)
  .handler(async ({ input, context }) => ({
    flags: await dbClient.snapshots.findFlags({
      organizationId: context.organizationId,
      buildId: input.buildId,
      baseline: !input.buildId,
    }),
  }))
  .actionable();

const REBUILD_ERROR_MESSAGES: Record<SnapshotRebuildBlockedReason | "ARTIFACT_MISSING", string> = {
  NOT_SETTLED: "this snapshot is still being captured",
  BUILD_CANCELED: "this build was canceled",
  NOT_LATEST_ON_BRANCH: "a newer build has landed on this branch",
  SNAPSHOT_SKIPPED: "this story is skipped",
  ARTIFACT_MISSING: "this build's storybook has been cleaned up",
};

export const rebuild = os.snapshots.rebuild
  .use(callerMiddleware("builds", "write"))
  .use(reviewerMiddleware)
  .use(organizationBuildMiddleware)
  .handler(async ({ input, context }) => {
    const result = await rebuildSnapshotsService(
      context.build.id,
      input.snapshotIds,
      context.user.id,
    );

    if (result.status === "error") {
      if (result.error === "BUILD_NOT_FOUND" || result.error === "SNAPSHOT_NOT_FOUND") {
        throw new ORPCError("NOT_FOUND");
      }

      throw new ORPCError(
        result.error === "ARTIFACT_MISSING" ? "PRECONDITION_FAILED" : "CONFLICT",
        { message: REBUILD_ERROR_MESSAGES[result.error] },
      );
    }

    return { ok: true as const };
  })
  .actionable();

export const getThroughput = os.snapshots.getThroughput
  .use(authenticatedMiddleware)
  .handler(async ({ context }) => {
    const buckets = getThroughputBuckets();
    const rows = await dbClient.buildSnapshotCounts.sumByStatus({
      organizationId: context.organizationId,
      buckets,
    });

    return { buckets: fillThroughputBuckets(buckets, rows) };
  })
  .actionable();

export const getCaptureDurations = os.snapshots.getCaptureDurations
  .use(authenticatedMiddleware)
  .handler(async ({ context: { organizationId } }) => {
    const firstDay = getFirstCaptureDurationDay();
    const rows = await dbClient.dailyCaptureDurations.findPercentiles({
      organizationId,
      since: firstDay,
    });

    return {
      overall: rows.find(({ day }) => day === null) ?? null,
      days: fillCaptureDurationDays(firstDay, rows),
    };
  })
  .actionable();
