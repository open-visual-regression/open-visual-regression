import { v7 as uuidv7 } from "uuid";

import { dbClient } from "@ovr/db/client";
import type {
  BuildProcessingStatus,
  BuildReviewStatus,
  BuildType,
  DiffHighlight,
  DiffProcessingStatus,
  SnapshotStatus,
} from "@ovr/db/schema";
import { createLogger } from "@ovr/logger";
import { QueueUnavailableError, type CanceledBuildJobs } from "@ovr/queue";
import {
  cancelBuildJobs,
  enqueueCaptureGroups,
  enqueueExtract,
  enqueuePublishCommitStatus,
  enqueuePublishStatus,
  publishBuildStatusEvent,
} from "@ovr/queue/producer";
import { storage } from "@ovr/storage";
import {
  toExternalRequestAllowlist,
  type BlockExternalRequests,
  type ScreenshotStability,
} from "@ovr/storybook-compat/parameters";

import { toCaptureGroups } from "./lib/captureGroups";
import {
  buildDuration,
  buildsCreated,
  buildsFinished,
  snapshotsRebuilt,
  toBuildSize,
  type BuildFinishReason,
} from "./lib/metrics";
import { resolveBaseBranch } from "./stackedBuilds";
import type { Result } from "./types";

const logger = createLogger("builds");

type Viewport = {
  name?: string;
  browser: string;
  viewportWidth: number;
  viewportHeight?: number;
  default?: boolean;
};

type CreateBuildInput = {
  buildId?: string;
  projectId: string;
  branch: string;
  commitSha: string;
  pullRequestNumber?: number;
  baseBuildId?: string;
  baseBranch?: string;
  baseCommitShas?: string[];
  name?: string;
  author?: string;
  buildType?: BuildType;
};

type ConfirmBuildUploadInput = {
  targets: { id: string; title: string; name: string; file?: string }[];
  viewports: Viewport[];
  diffThreshold: number;
  diffHighlight?: DiffHighlight;
  waitForTimeout?: number;
  blockExternalRequests?: BlockExternalRequests;
  screenshotStability?: ScreenshotStability;
  reducedMotion?: boolean;
  deviceScaleFactor?: number;
  unaffectedTargetIds?: string[];
  unaffectedSinceParentTargetIds?: string[];
};

export const DEFAULT_DIFF_THRESHOLD = 0.05;

export const getArtifactPath = (projectId: string, buildId: string): string =>
  `${projectId}/builds/${buildId}/artifact.tar.gz`;

// One publish job per commit for a build on the combined status check, otherwise per build. The
// worker re-reads the builds when it runs, so updates that land close together collapse into one.
const enqueueGitStatusPublish = async (buildId: string): Promise<void> => {
  const build = await dbClient.builds.findById(buildId);
  if (!build) {
    return;
  }

  if (!build.combinedStatusCheck) {
    await enqueuePublishStatus({ buildId });
    return;
  }

  const project = await dbClient.projects.findById(build.projectId);
  if (project) {
    await enqueuePublishCommitStatus({
      organizationId: project.organizationId,
      commitSha: build.commitSha,
    });
  }
};

export const publishStatusEvent = async (buildId: string): Promise<void> => {
  try {
    const build = await dbClient.builds.findById(buildId);
    if (build) {
      await publishBuildStatusEvent({
        buildId,
        processingStatus: build.processingStatus,
        reviewStatus: build.reviewStatus,
        errorMessage: build.errorMessage,
      });
    }
  } catch (error) {
    logger.error({ err: error, buildId }, "failed to publish build status event");
  }
};

export const publishStatus = async (buildId: string): Promise<void> => {
  try {
    await enqueueGitStatusPublish(buildId);
  } catch (error) {
    logger.error({ err: error, buildId }, "failed to enqueue git status publish");
  }

  await publishStatusEvent(buildId);
};

export const failBuild = async (
  buildId: string,
  message: string | undefined,
  reason: BuildFinishReason,
): Promise<void> => {
  await dbClient.builds.updateProcessingStatus(buildId, "error", message);
  await dbClient.buildSnapshotCounts.refresh(buildId);
  buildsFinished.add(1, { processing_status: "error", reason });
  await publishStatus(buildId);
};

const cancelInProgressBuild = async (
  buildId: string,
  canceledBy: string | null,
  reason: "canceled" | "superseded",
): Promise<string[] | null> => {
  const diffIds = await dbClient.transaction(async (tx) => {
    const canceledBuild = await dbClient.builds.cancelIfInProgress(buildId, canceledBy, tx);
    if (!canceledBuild) {
      return null;
    }

    await dbClient.snapshots.markUnfinishedAs(buildId, "canceled", tx);
    const canceledDiffIds = await dbClient.diffs.markPendingAs(buildId, "canceled", tx);
    await dbClient.buildSnapshotCounts.refresh(buildId, tx);
    return canceledDiffIds;
  });

  if (diffIds) {
    buildsFinished.add(1, { processing_status: "canceled", reason });
  }

  return diffIds;
};

type SupersedingBuild = {
  id: string;
  projectId: string;
  branch: string;
  createdAt: string;
};

const hasUnresolvedRetries = async (buildId: string): Promise<boolean> =>
  (await dbClient.snapshotRetries.findUnresolvedByBuild(buildId)).length > 0;

export const supersedeInFlightBuilds = async (
  build: SupersedingBuild,
  { gitMainBranch }: BaselineProject,
): Promise<string[]> => {
  if (!build.branch.trim()) {
    return [];
  }

  const stale = await dbClient.builds.findMany({
    projectIds: [build.projectId],
    branches: [build.branch],
    processingStatuses: ["queued", "processing"],
    createdBefore: { createdAt: build.createdAt, id: build.id },
  });

  const canceled: CanceledBuildJobs[] = [];

  for (const staleBuild of stale) {
    // Canceling a main build during its retries would leave a flaked image as the baseline.
    if (staleBuild.branch === gitMainBranch && (await hasUnresolvedRetries(staleBuild.id))) {
      continue;
    }

    const diffIds = await cancelInProgressBuild(staleBuild.id, null, "superseded");
    if (diffIds) {
      canceled.push({ buildId: staleBuild.id, diffIds });
    }
  }

  if (canceled.length === 0) {
    return [];
  }

  const supersededBuildIds = canceled.map(({ buildId }) => buildId);
  logger.info(
    { buildId: build.id, branch: build.branch, supersededBuildIds },
    "superseded in-flight builds on the branch",
  );

  try {
    await cancelBuildJobs(canceled);
  } catch (error) {
    logger.error(
      { err: error, buildId: build.id },
      "failed to remove queued jobs for superseded builds",
    );
  }

  await Promise.all(supersededBuildIds.map((buildId) => publishStatus(buildId)));

  return supersededBuildIds;
};

const RETRY_WINDOW_MS = 60 * 60 * 1000;

const isRetryOfPendingUpload = async (
  buildId: string,
  projectId: string,
  callerId: string | null,
): Promise<boolean> => {
  const existing = await dbClient.builds.findById(buildId);

  if (
    !existing ||
    existing.projectId !== projectId ||
    existing.createdBy !== callerId ||
    existing.processingStatus !== "queued" ||
    Date.now() - new Date(existing.createdAt).getTime() > RETRY_WINDOW_MS
  ) {
    return false;
  }

  return !(await dbClient.buildExtractDefaults.findByBuild(buildId));
};

type BaselineProject = { id: string; gitMainBranch: string };

// Only a successful main-branch build of the same project can be a branch build's base.
// Anything else is ignored rather than failing the upload, and the build is compared
// against the latest baselines instead.
const resolveBaseBuildId = async (
  project: BaselineProject,
  input: Pick<CreateBuildInput, "baseBuildId" | "branch">,
): Promise<string | null> => {
  if (!input.baseBuildId || input.branch === project.gitMainBranch) {
    return null;
  }

  const base = await dbClient.builds.findById(input.baseBuildId);

  if (
    base?.projectId === project.id &&
    base.branch === project.gitMainBranch &&
    base.processingStatus === "success"
  ) {
    return base.id;
  }

  logger.warn(
    { projectId: project.id, baseBuildId: input.baseBuildId },
    "ignoring a base build that isn't a successful main-branch build of this project",
  );
  return null;
};

// `callerId` is the user behind the upload, or null when there isn't one, such as an API key
// whose creator has been deleted.
export const createBuild = async (
  input: CreateBuildInput,
  callerId: string | null,
): Promise<Result<string, "PROJECT_NOT_FOUND" | "BUILD_ID_CONFLICT">> => {
  const project = await dbClient.projects.findById(input.projectId);

  if (!project) {
    return { status: "error", error: "PROJECT_NOT_FOUND" };
  }

  const buildId = input.buildId ?? uuidv7();
  const baseBuildId = await resolveBaseBuildId(project, input);
  const baseBranch = resolveBaseBranch({
    branch: input.branch,
    baseBranch: input.baseBranch,
    mainBranch: project.gitMainBranch,
  });

  const build = await dbClient.transaction(async (tx) => {
    const created = await dbClient.builds.createIfAbsent({
      tx,
      id: buildId,
      projectId: input.projectId,
      branch: input.branch,
      commitSha: input.commitSha,
      pullRequestNumber: input.pullRequestNumber,
      baseBuildId,
      name: input.name,
      author: input.author,
      processingStatus: "queued",
      captureMode: "worker",
      buildType: input.buildType ?? "storybook",
      combinedStatusCheck: project.combinedStatusCheck,
      artifactPath: getArtifactPath(input.projectId, buildId),
      createdBy: callerId,
    });
    if (created) {
      await dbClient.projects.incrementTotalBuildsCount(input.projectId, tx);
    }

    if (created && baseBranch) {
      await dbClient.stackedBuilds.create({
        tx,
        buildId,
        baseBranch,
        baseCommitShas: input.baseCommitShas,
      });
    }
    return created;
  });

  if (!build) {
    return (await isRetryOfPendingUpload(buildId, input.projectId, callerId))
      ? { status: "ok", data: buildId }
      : { status: "error", error: "BUILD_ID_CONFLICT" };
  }

  buildsCreated.add(1, { build_type: build.buildType, trigger: "upload" });

  await supersedeInFlightBuilds(build, project);
  await publishStatus(buildId);

  return { status: "ok", data: buildId };
};

export const confirmBuildUpload = async (
  buildId: string,
  input: ConfirmBuildUploadInput,
): Promise<
  Result<
    void,
    "BUILD_NOT_FOUND" | "BUILD_CANCELED" | "BUILD_FAILED" | "ARTIFACT_MISSING" | "QUEUE_UNAVAILABLE"
  >
> => {
  const build = await dbClient.builds.findById(buildId);

  if (!build) {
    return { status: "error", error: "BUILD_NOT_FOUND" };
  }

  if (build.processingStatus === "canceled") {
    return { status: "error", error: "BUILD_CANCELED" };
  }

  if (build.processingStatus === "error") {
    return { status: "error", error: "BUILD_FAILED" };
  }

  if (!(await storage.objectExists(build.artifactPath))) {
    return { status: "error", error: "ARTIFACT_MISSING" };
  }

  const targetIds = new Set(input.targets.map((target) => target.id));
  const unaffectedTargetIds = (input.unaffectedTargetIds ?? []).filter((id) => targetIds.has(id));
  const externalRequestAllowlist = toExternalRequestAllowlist(input.blockExternalRequests);

  try {
    if (input.unaffectedSinceParentTargetIds) {
      await dbClient.stackedBuilds.setUnaffectedSinceParent(
        buildId,
        input.unaffectedSinceParentTargetIds.filter((id) => targetIds.has(id)),
      );
    }
    await dbClient.buildExtractDefaults.create({
      buildId,
      targets: input.targets,
      viewports: input.viewports,
      diffThreshold: input.diffThreshold,
      diffHighlight: input.diffHighlight ?? null,
      waitForTimeout: input.waitForTimeout,
      screenshotStability: input.screenshotStability,
      reducedMotion: input.reducedMotion,
      deviceScaleFactor: input.deviceScaleFactor,
      externalRequestAllowlist,
      unaffectedTargetIds,
    });
    await enqueueExtract({
      buildId,
      artifactPath: build.artifactPath,
      targets: input.targets,
      viewports: input.viewports,
      diffThreshold: input.diffThreshold,
      diffHighlight: input.diffHighlight,
      waitForTimeout: input.waitForTimeout,
      screenshotStability: input.screenshotStability,
      reducedMotion: input.reducedMotion,
      deviceScaleFactor: input.deviceScaleFactor,
      externalRequestAllowlist,
      unaffectedTargetIds,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await failBuild(buildId, message, "enqueue_failed");

    if (error instanceof QueueUnavailableError) {
      return { status: "error", error: "QUEUE_UNAVAILABLE" };
    }

    throw error;
  }

  return { status: "ok", data: undefined };
};

export const findAncestorBuild = async (
  projectId: string,
  commitShas: string[],
): Promise<
  Result<
    { build: { id: string; commitSha: string } | null; mainBranch: string },
    "PROJECT_NOT_FOUND"
  >
> => {
  const project = await dbClient.projects.findById(projectId);

  if (!project) {
    return { status: "error", error: "PROJECT_NOT_FOUND" };
  }

  const candidates = await dbClient.builds.findMany({
    projectIds: [projectId],
    branches: [project.gitMainBranch],
    commitShas,
    processingStatuses: ["success"],
  });

  const nearest = commitShas
    .map((commitSha) => candidates.find((build) => build.commitSha === commitSha))
    .find((build) => build !== undefined);

  return {
    status: "ok",
    data: {
      build: nearest ? { id: nearest.id, commitSha: nearest.commitSha } : null,
      mainBranch: project.gitMainBranch,
    },
  };
};

export const findBaselineBuild = async (project: BaselineProject) => {
  const [build] = await dbClient.builds.findMany(
    {
      projectIds: [project.id],
      branches: [project.gitMainBranch],
      processingStatuses: ["success"],
    },
    { limit: 1 },
  );

  return build ? { id: build.id, commitSha: build.commitSha, createdAt: build.createdAt } : null;
};

export type RebuildBlockedReason = "NOT_SETTLED" | "NOT_LATEST_ON_BRANCH" | "NO_EXTRACT_DEFAULTS";

type BuildCandidate = {
  id: string;
  projectId: string;
  branch: string;
  createdAt: string;
  processingStatus: BuildProcessingStatus;
};

type ExtractDefaults = NonNullable<
  Awaited<ReturnType<typeof dbClient.buildExtractDefaults.findByBuild>>
>;

type BranchBuild = Pick<BuildCandidate, "id" | "projectId" | "branch" | "createdAt">;

export const findLatestBuildId = async (build: BranchBuild): Promise<string | null> => {
  const [newest] = await dbClient.builds.findMany(
    {
      projectIds: [build.projectId],
      branches: [build.branch],
      createdAfter: { createdAt: build.createdAt, id: build.id },
    },
    { limit: 1, sortDirection: "desc" },
  );

  return newest?.id ?? null;
};

export const checkIsLatestBuild = async (build: BranchBuild): Promise<boolean> =>
  (await findLatestBuildId(build)) === null;

type RebuildableOptions = { isLatestBuild?: boolean };

export const isBuildInProgress = (build: Pick<BuildCandidate, "processingStatus">): boolean =>
  build.processingStatus === "queued" || build.processingStatus === "processing";

export const checkRebuildable = async (
  build: BuildCandidate,
  options: RebuildableOptions = {},
): Promise<Result<ExtractDefaults, RebuildBlockedReason>> => {
  if (isBuildInProgress(build)) {
    return { status: "error", error: "NOT_SETTLED" };
  }

  const [isLatestBuild, extractDefaults] = await Promise.all([
    options.isLatestBuild ?? checkIsLatestBuild(build),
    dbClient.buildExtractDefaults.findByBuild(build.id),
  ]);

  if (!isLatestBuild) {
    return { status: "error", error: "NOT_LATEST_ON_BRANCH" };
  }

  if (!extractDefaults) {
    return { status: "error", error: "NO_EXTRACT_DEFAULTS" };
  }

  return { status: "ok", data: extractDefaults };
};

export const rebuildBuild = async (
  buildId: string,
  requestedBy: string,
): Promise<Result<string, "BUILD_NOT_FOUND" | "ARTIFACT_MISSING" | RebuildBlockedReason>> => {
  const source = await dbClient.builds.findById(buildId);

  if (!source) {
    return { status: "error", error: "BUILD_NOT_FOUND" };
  }

  const rebuildable = await checkRebuildable(source);

  if (rebuildable.status === "error") {
    return rebuildable;
  }

  const extractDefaults = rebuildable.data;

  if (!(await storage.objectExists(source.artifactPath))) {
    return { status: "error", error: "ARTIFACT_MISSING" };
  }

  const stackedBuild = await dbClient.stackedBuilds.findByBuild(source.id);
  const unaffectedSinceParentTargetIds = stackedBuild
    ? await dbClient.stackedBuilds.findUnaffectedSinceParent(source.id)
    : null;
  const rebuildId = uuidv7();
  const artifactPath = getArtifactPath(source.projectId, rebuildId);

  await dbClient.transaction(async (tx) => {
    await dbClient.builds.create({
      tx,
      id: rebuildId,
      projectId: source.projectId,
      branch: source.branch,
      commitSha: source.commitSha,
      pullRequestNumber: source.pullRequestNumber,
      baseBuildId: source.baseBuildId,
      name: source.name,
      author: source.author,
      processingStatus: "queued",
      captureMode: source.captureMode,
      buildType: source.buildType,
      combinedStatusCheck: source.combinedStatusCheck,
      artifactPath,
      createdBy: requestedBy,
    });
    await dbClient.buildExtractDefaults.create({
      tx,
      buildId: rebuildId,
      targets: extractDefaults.targets,
      viewports: extractDefaults.viewports,
      diffThreshold: extractDefaults.diffThreshold,
      diffHighlight: extractDefaults.diffHighlight,
      waitForTimeout: extractDefaults.waitForTimeout,
      screenshotStability: extractDefaults.screenshotStability,
      reducedMotion: extractDefaults.reducedMotion,
      deviceScaleFactor: extractDefaults.deviceScaleFactor,
      externalRequestAllowlist: extractDefaults.externalRequestAllowlist,
      unaffectedTargetIds: extractDefaults.unaffectedTargetIds,
    });

    if (stackedBuild) {
      await dbClient.stackedBuilds.create({
        tx,
        buildId: rebuildId,
        baseBranch: stackedBuild.baseBranch,
        baseCommitShas: stackedBuild.baseCommitShas,
        unaffectedSinceParentTargetIds,
      });
    }
    await dbClient.projects.incrementTotalBuildsCount(source.projectId, tx);
  });

  buildsCreated.add(1, { build_type: source.buildType, trigger: "rebuild" });

  try {
    await storage.copyObject(source.artifactPath, artifactPath);
    await enqueueExtract({
      buildId: rebuildId,
      artifactPath,
      targets: extractDefaults.targets,
      viewports: extractDefaults.viewports,
      diffThreshold: extractDefaults.diffThreshold,
      diffHighlight: extractDefaults.diffHighlight ?? undefined,
      waitForTimeout: extractDefaults.waitForTimeout,
      screenshotStability: extractDefaults.screenshotStability,
      reducedMotion: extractDefaults.reducedMotion,
      deviceScaleFactor: extractDefaults.deviceScaleFactor,
      externalRequestAllowlist: extractDefaults.externalRequestAllowlist,
      unaffectedTargetIds: extractDefaults.unaffectedTargetIds,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await failBuild(rebuildId, message, "enqueue_failed");
    throw error;
  }

  logger.info({ buildId: rebuildId, sourceBuildId: source.id, requestedBy }, "rebuilt build");

  await publishStatus(rebuildId);

  return { status: "ok", data: rebuildId };
};

export type SnapshotRebuildBlockedReason =
  | "NOT_SETTLED"
  | "BUILD_CANCELED"
  | "NOT_LATEST_ON_BRANCH"
  | "SNAPSHOT_SKIPPED";

type SnapshotRebuildCandidate = {
  status: SnapshotStatus;
  diff: { processingStatus: DiffProcessingStatus } | null | undefined;
};

// A snapshot has settled once it is captured and diffed, even while the rest of its build runs.
const isSnapshotSettled = (snapshot: SnapshotRebuildCandidate): boolean =>
  (snapshot.status === "success" || snapshot.status === "error") &&
  snapshot.diff != null &&
  snapshot.diff.processingStatus !== "pending";

export const checkSnapshotsRebuildable = async (
  build: BuildCandidate,
  snapshots: SnapshotRebuildCandidate[],
  options: RebuildableOptions = {},
): Promise<Result<void, SnapshotRebuildBlockedReason>> => {
  if (build.processingStatus === "canceled") {
    return { status: "error", error: "BUILD_CANCELED" };
  }

  if (snapshots.some((snapshot) => snapshot.status === "skipped")) {
    return { status: "error", error: "SNAPSHOT_SKIPPED" };
  }

  if (isBuildInProgress(build) && !snapshots.every(isSnapshotSettled)) {
    return { status: "error", error: "NOT_SETTLED" };
  }

  if (!(await (options.isLatestBuild ?? checkIsLatestBuild(build)))) {
    return { status: "error", error: "NOT_LATEST_ON_BRANCH" };
  }

  return { status: "ok", data: undefined };
};

export const rebuildSnapshots = async (
  buildId: string,
  snapshotIds: string[],
  requestedBy: string,
): Promise<
  Result<
    void,
    "BUILD_NOT_FOUND" | "SNAPSHOT_NOT_FOUND" | "ARTIFACT_MISSING" | SnapshotRebuildBlockedReason
  >
> => {
  const build = await dbClient.builds.findById(buildId);

  if (!build) {
    return { status: "error", error: "BUILD_NOT_FOUND" };
  }

  const requested = new Set(snapshotIds);
  const [buildSnapshots, buildDiffs] = await Promise.all([
    dbClient.snapshots.findByBuild(buildId),
    dbClient.diffs.findByBuild(buildId),
  ]);
  const snapshots = buildSnapshots.filter((snapshot) => requested.has(snapshot.id));

  if (snapshots.length !== requested.size) {
    return { status: "error", error: "SNAPSHOT_NOT_FOUND" };
  }

  const diffsBySnapshot = new Map(buildDiffs.map((diff) => [diff.snapshotId, diff]));
  const rebuildable = await checkSnapshotsRebuildable(
    build,
    snapshots.map((snapshot) => ({
      status: snapshot.status,
      diff: diffsBySnapshot.get(snapshot.id),
    })),
  );

  if (rebuildable.status === "error") {
    return rebuildable;
  }

  if (!(await storage.objectExists(build.artifactPath))) {
    return { status: "error", error: "ARTIFACT_MISSING" };
  }

  await dbClient.transaction(async (tx) => {
    for (const snapshot of snapshots) {
      await dbClient.diffs.removeBySnapshot(snapshot.id, tx);
      await dbClient.snapshotRetries.removeBySnapshot(snapshot.id, tx);
      await dbClient.snapshotLogs.removeBySnapshot(snapshot.id, tx);
      await dbClient.snapshots.requeue(snapshot.id, tx);
    }

    // A build that is still running picks the requeued snapshots up as it goes.
    if (!isBuildInProgress(build)) {
      await dbClient.builds.updateProcessingStatus(buildId, "queued", null, tx);
    }
  });
  await dbClient.buildSnapshotCounts.refresh(buildId);

  try {
    await enqueueCaptureGroups(buildId, toCaptureGroups(snapshots));
  } catch (error) {
    logger.error({ err: error, buildId, snapshotIds }, "failed to queue rebuilt snapshots");
    const message = error instanceof Error ? error.message : String(error);
    await dbClient.transaction(async (tx) => {
      await dbClient.snapshots.markUnfinishedAs(buildId, "error", tx);
      await dbClient.builds.updateProcessingStatus(buildId, "error", message, tx);
      await dbClient.buildSnapshotCounts.refresh(buildId, tx);
    });
    buildsFinished.add(1, { processing_status: "error", reason: "enqueue_failed" });
    try {
      await cancelBuildJobs([{ buildId, diffIds: [] }]);
    } catch (cancelError) {
      logger.error({ err: cancelError, buildId }, "failed to remove queued jobs for errored build");
    }
    await publishStatus(buildId);
    throw error;
  }

  snapshotsRebuilt.add(snapshots.length, { build_type: build.buildType });

  logger.info({ buildId, snapshotIds, requestedBy }, "rebuilt snapshots");

  await publishStatus(buildId);

  return { status: "ok", data: undefined };
};

export const cancelBuild = async (
  buildId: string,
  canceledBy: string,
): Promise<Result<void, "BUILD_NOT_FOUND" | "NOT_CANCELABLE">> => {
  const diffIds = await cancelInProgressBuild(buildId, canceledBy, "canceled");

  if (!diffIds) {
    const build = await dbClient.builds.findById(buildId);
    return { status: "error", error: build ? "NOT_CANCELABLE" : "BUILD_NOT_FOUND" };
  }

  logger.info({ buildId, canceledBy }, "canceled build");

  try {
    await cancelBuildJobs([{ buildId, diffIds }]);
  } catch (error) {
    logger.error({ err: error, buildId }, "failed to remove queued jobs for canceled build");
  }

  await publishStatus(buildId);

  return { status: "ok", data: undefined };
};

type BuildDiff = Awaited<ReturnType<typeof dbClient.diffs.findByBuild>>[number];

const computeBuildReviewStatus = (diffs: BuildDiff[]): BuildReviewStatus => {
  if (diffs.some((diff) => diff.reviewStatus === "rejected")) {
    return "rejected";
  }

  if (diffs.some((diff) => diff.reviewStatus === "needs_review")) {
    return "needs_review";
  }

  if (diffs.some((diff) => diff.reviewStatus === "approved")) {
    return "approved";
  }

  if (diffs.some((diff) => diff.reviewStatus === "auto_approved")) {
    return "auto_approved";
  }

  return "unchanged";
};

const SNAPSHOT_ERROR_MESSAGE = "Some snapshots encountered an error";

const refreshMedianCaptureDurations = async (buildId: string): Promise<void> => {
  try {
    await dbClient.buildMedianCaptureDurations.refresh(buildId);
  } catch (error) {
    logger.error({ err: error, buildId }, "failed to save median capture durations");
  }
};

export const finalizeBuild = async (buildId: string): Promise<void> => {
  await dbClient.buildSnapshotCounts.refresh(buildId);

  const build = await dbClient.builds.findById(buildId);
  if (build?.processingStatus === "canceled") {
    return;
  }

  await refreshMedianCaptureDurations(buildId);

  const diffs = await dbClient.diffs.findByBuild(buildId);

  const hasProcessingError = diffs.some((diff) => diff.processingStatus === "error");
  const processingStatus = hasProcessingError ? "error" : "success";
  const reviewStatus = computeBuildReviewStatus(diffs);

  await dbClient.builds.updateResult(buildId, {
    processingStatus,
    reviewStatus,
    errorMessage: hasProcessingError ? SNAPSHOT_ERROR_MESSAGE : null,
  });

  // Skip retried finalize jobs.
  if (build?.processingStatus === "queued" || build?.processingStatus === "processing") {
    buildsFinished.add(1, { processing_status: processingStatus, reason: "finalized" });
    // Skipped snapshots have no diff, so they don't count toward size.
    buildDuration.record((Date.now() - Date.parse(build.createdAt)) / 1000, {
      processing_status: processingStatus,
      size: toBuildSize(diffs.length),
    });
  }

  logger.info(
    {
      buildId,
      processingStatus,
      reviewStatus,
      snapshotCount: diffs.length,
      durationMs: build ? Date.now() - Date.parse(build.createdAt) : undefined,
    },
    "build finalized",
  );

  const changed =
    build?.processingStatus !== processingStatus || build?.reviewStatus !== reviewStatus;

  if (changed) {
    await publishStatus(buildId);
  }
};

export const updateBuildReviewStatus = async (buildId: string): Promise<void> => {
  const build = await dbClient.builds.findById(buildId);
  if (!build || build.processingStatus === "canceled") {
    return;
  }

  const diffs = await dbClient.diffs.findByBuild(buildId);
  const reviewStatus = computeBuildReviewStatus(diffs);

  if (reviewStatus === build.reviewStatus) {
    return;
  }

  await dbClient.builds.updateReviewStatus(buildId, reviewStatus);

  await publishStatus(buildId);
};
