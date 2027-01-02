import { Queue } from "bullmq";
import type { Job, JobType, JobsOptions } from "bullmq";
import { Cluster, Redis } from "ioredis";
import type { RedisOptions } from "ioredis";
import { z } from "zod";

import type { DiffHighlight, JobName, ScreenshotStability } from "@ovr/db/schema";
import { createLogger } from "@ovr/logger";

const logger = createLogger("queue");

export type RedisConnection = Redis | Cluster;

// No `.catch`: a mistyped mode must fail rather than fall back to standalone.
const redisModeSchema = z
  .enum(["standalone", "cluster"], { error: "REDIS_MODE must be standalone or cluster" })
  .default("standalone");

export const buildRedisConnection = (
  redisUrl: string,
  options: RedisOptions = {},
): RedisConnection => {
  const url = new URL(redisUrl);
  const host = url.hostname;
  const port = Number(url.port) || 6379;
  const auth = {
    username: url.username || undefined,
    password: url.password || undefined,
    tls: url.protocol === "rediss:" ? {} : undefined,
  };

  if (redisModeSchema.parse(process.env.REDIS_MODE || undefined) === "standalone") {
    return new Redis({
      host,
      port,
      ...auth,
      db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : undefined,
      ...options,
    });
  }

  const { lazyConnect, retryStrategy, enableOfflineQueue, ...redisOptions } = options;
  return new Cluster([{ host, port }], {
    // Keep hostnames so TLS certificates validate.
    dnsLookup: (address, callback) => callback(null, address),
    lazyConnect,
    enableOfflineQueue,
    clusterRetryStrategy: retryStrategy,
    redisOptions: { ...auth, ...redisOptions },
  });
};

export class QueueUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("The build queue is unavailable: could not reach Redis", { cause });
    this.name = "QueueUnavailableError";
  }
}

const isConnected = (connection: RedisConnection): boolean =>
  connection.status === "ready" ||
  (connection instanceof Cluster && connection.status === "connect");

export const waitForConnection = async (
  connection: RedisConnection,
  timeoutMs: number,
): Promise<void> => {
  if (isConnected(connection)) {
    return;
  }

  if (connection.status === "end") {
    throw new QueueUnavailableError();
  }

  if (connection.status === "wait") {
    connection.connect().catch(() => undefined);
  }

  await new Promise<void>((resolve, reject) => {
    let lastError: unknown;

    const onReady = (): void => {
      cleanup();
      resolve();
    };
    const onError = (error: unknown): void => {
      lastError = error;
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new QueueUnavailableError(lastError));
    }, timeoutMs);
    const cleanup = (): void => {
      clearTimeout(timer);
      connection.off("ready", onReady);
      connection.off("error", onError);
    };

    connection.on("ready", onReady);
    connection.on("error", onError);

    if (isConnected(connection)) {
      onReady();
    }
  });
};

// The hash tag keeps each queue's keys in one cluster slot, avoiding CROSSSLOT.
export const queueOptions = (
  connection: RedisConnection,
): { connection: RedisConnection; prefix: string } => ({
  connection,
  prefix: connection.isCluster ? "{bull}" : "bull",
});

export enum QueueName {
  BUILD_EXTRACT = "build-extract",
  SNAPSHOT_CAPTURE = "snapshot-capture",
  SNAPSHOT_DIFF = "snapshot-diff",
  SNAPSHOT_RETRY = "snapshot-retry",
  BUILD_FINALIZE = "build-finalize",
  BUILD_PURGE_DISPATCH = "build-purge-dispatch",
  BUILD_PURGE = "build-purge",
  PROJECT_PURGE = "project-purge",
  BUILD_REAPER = "build-reaper",
  STACKED_BUILD = "stacked-build",
  GIT_STATUS_PUBLISH = "git-status-publish",
  GIT_COMMIT_STATUS_PUBLISH = "git-commit-status-publish",
  FLAKY_SNAPSHOT_DISPATCH = "flaky-snapshot-dispatch",
  FLAKY_SNAPSHOT_SCAN = "flaky-snapshot-scan",
}

export type ExtractJobPayload = {
  buildId: string;
  artifactPath: string;
  targets: {
    id: string;
    title: string;
    name: string;
    file?: string;
  }[];
  viewports: {
    name?: string;
    browser: string;
    viewportWidth: number;
    viewportHeight?: number;
    default?: boolean;
  }[];
  diffThreshold: number;
  /** Absent on jobs queued before builds could set the diff highlight. */
  diffHighlight?: DiffHighlight;
  /** Absent on jobs queued before stories could wait before capture. */
  waitForTimeout?: number;
  /** Absent on jobs queued before screenshots could be retaken until stable. */
  screenshotStability?: ScreenshotStability;
  /** Absent on jobs queued before reduced motion could be emulated. */
  reducedMotion?: boolean;
  /** Absent on jobs queued before the device scale factor could be set. */
  deviceScaleFactor?: number;
  /** Absent on jobs queued before external requests could be blocked. */
  externalRequestAllowlist?: string[] | null;
  /** Absent on jobs queued before targets could be marked unaffected. */
  unaffectedTargetIds?: string[];
};

export type CaptureGroupJobPayload = {
  buildId: string;
  browser: string;
  /** Absent on jobs queued before external requests could be blocked. */
  externalRequestAllowlist?: string[] | null;
  /** Absent on jobs queued before the device scale factor could be set. */
  deviceScaleFactor?: number;
  snapshotIds: string[];
  /** Unix seconds the build's groups are due under the deadline policy; absent under the others. */
  deadline?: number;
};

export type DiffJobPayload = {
  snapshotId: string;
  diffId: string;
};

export type SnapshotRetryGroupJobPayload = Omit<
  CaptureGroupJobPayload,
  "deadline" | "snapshotIds"
> & { retryIds: string[] };

export type FinalizeJobPayload = {
  buildId: string;
};

export type PurgeDispatchJobPayload = Record<string, never>;

export type PurgeJobPayload = {
  projectId: string;
};

export type ProjectPurgeJobPayload = {
  projectId: string;
};

export type ReaperJobPayload = Record<string, never>;

export type StackedBuildJobPayload = Record<string, never>;

export type GitStatusPublishJobPayload = {
  buildId: string;
};

export type GitCommitStatusPublishJobPayload = {
  organizationId: string;
  commitSha: string;
};

export type FlakySnapshotDispatchJobPayload = Record<string, never>;

export type FlakySnapshotScanJobPayload = {
  projectId: string;
};

const RETENTION: Pick<JobsOptions, "removeOnComplete" | "removeOnFail"> = {
  removeOnComplete: { age: 60 * 60, count: 1000 },
  removeOnFail: { age: 7 * 24 * 60 * 60, count: 1000 },
};

const JOB_OPTIONS: Record<QueueName, JobsOptions> = {
  [QueueName.BUILD_EXTRACT]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...RETENTION,
  },
  [QueueName.SNAPSHOT_CAPTURE]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...RETENTION,
  },
  [QueueName.SNAPSHOT_DIFF]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...RETENTION,
  },
  [QueueName.SNAPSHOT_RETRY]: {
    backoff: { type: "fixed", delay: 1000 },
    removeOnComplete: true,
    removeOnFail: true,
  },
  [QueueName.BUILD_FINALIZE]: {
    attempts: 3,
    backoff: { type: "fixed", delay: 1000 },
    removeOnComplete: true,
    removeOnFail: true,
  },
  [QueueName.BUILD_PURGE_DISPATCH]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    ...RETENTION,
  },
  [QueueName.BUILD_PURGE]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...RETENTION,
  },
  [QueueName.PROJECT_PURGE]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...RETENTION,
  },
  [QueueName.BUILD_REAPER]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...RETENTION,
  },
  [QueueName.STACKED_BUILD]: {
    attempts: 1,
    removeOnComplete: true,
    removeOnFail: RETENTION.removeOnFail,
  },
  [QueueName.GIT_STATUS_PUBLISH]: {
    attempts: 5,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: true,
    removeOnFail: true,
  },
  [QueueName.GIT_COMMIT_STATUS_PUBLISH]: {
    attempts: 5,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: true,
    removeOnFail: true,
  },
  [QueueName.FLAKY_SNAPSHOT_DISPATCH]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    ...RETENTION,
  },
  [QueueName.FLAKY_SNAPSHOT_SCAN]: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...RETENTION,
  },
};

const enqueue = async <T>(
  queueName: QueueName,
  payload: T,
  connection: RedisConnection,
  extraOpts?: JobsOptions,
): Promise<Job<T>> => {
  const queue = new Queue<T, void, string, T, void, string>(queueName, queueOptions(connection));
  try {
    return await queue.add(queueName, payload, { ...JOB_OPTIONS[queueName], ...extraOpts });
  } finally {
    await queue.close();
  }
};

export const enqueueExtract = (
  payload: ExtractJobPayload,
  connection: RedisConnection,
): Promise<Job<ExtractJobPayload>> =>
  enqueue(QueueName.BUILD_EXTRACT, payload, connection, { jobId: payload.buildId });

export const enqueueCaptureGroup = (
  payload: CaptureGroupJobPayload,
  connection: RedisConnection,
): Promise<Job<CaptureGroupJobPayload>> => enqueue(QueueName.SNAPSHOT_CAPTURE, payload, connection);

// deadline makes a build due DEADLINE_SECONDS_PER_SNAPSHOT per snapshot after it's queued, capped at
// the max deadline, and workers take the earliest: small builds go first, but none queued after a
// build's deadline can pass it.
// round-robin gives a build's nth group of each browser priority n, counted from the round workers
// are on, so a new build joins that round instead of jumping ahead of every queued build.
export const captureQueuePolicySchema = z
  .enum(["deadline", "round-robin", "fifo"])
  .catch("deadline");

export type CaptureQueuePolicy = z.infer<typeof captureQueuePolicySchema>;

// Lower runs large builds sooner, but small builds queued behind them wait longer.
export const DEFAULT_CAPTURE_MAX_DEADLINE_MINUTES = 15;

export const captureMaxDeadlineMinutesSchema = z.coerce
  .number()
  .positive()
  .catch(DEFAULT_CAPTURE_MAX_DEADLINE_MINUTES);

const LOWEST_PRIORITY = 2_097_151;

const DEADLINE_SECONDS_PER_SNAPSHOT = 5;

const nextPrioritized = async (
  queue: Queue<CaptureGroupJobPayload>,
): Promise<Job<CaptureGroupJobPayload> | undefined> => {
  const [next] = await queue.getJobs(["prioritized"], 0, 0, true);
  return next;
};

// The next prioritized group's priority, or 1 once the queue drains.
const currentRound = async (queue: Queue<CaptureGroupJobPayload>): Promise<number> =>
  Math.max((await nextPrioritized(queue))?.opts.priority ?? 1, 1);

// Deadline priorities are seconds since an epoch the earliest queued group carries, which resets
// once the queue drains.
const deadlineEpoch = async (
  queue: Queue<CaptureGroupJobPayload>,
  now: number,
): Promise<number> => {
  const next = await nextPrioritized(queue);
  if (next?.data.deadline === undefined || !next.opts.priority) {
    return now - 1;
  }
  return Math.min(next.data.deadline - next.opts.priority, now - 1);
};

// A build's groups share one priority, so their queue order alternates browsers.
const interleaveBrowsers = <T extends { browser: string }>(groups: T[]): T[] => {
  const indexes = new Map<string, number>();
  return groups
    .map((group) => {
      const index = indexes.get(group.browser) ?? 0;
      indexes.set(group.browser, index + 1);
      return { group, index };
    })
    .sort((a, b) => a.index - b.index)
    .map(({ group }) => group);
};

export const enqueueCaptureGroups = async (
  buildId: string,
  groups: Omit<CaptureGroupJobPayload, "buildId">[],
  connection: RedisConnection,
  policy: CaptureQueuePolicy,
  maxDeadlineMinutes = DEFAULT_CAPTURE_MAX_DEADLINE_MINUTES,
): Promise<Job<CaptureGroupJobPayload>[]> => {
  if (groups.length === 0) {
    return [];
  }

  const queue = new Queue<
    CaptureGroupJobPayload,
    void,
    string,
    CaptureGroupJobPayload,
    void,
    string
  >(QueueName.SNAPSHOT_CAPTURE, queueOptions(connection));

  try {
    if (policy === "deadline") {
      const now = Math.floor(Date.now() / 1000);
      const snapshots = groups.reduce((count, group) => count + group.snapshotIds.length, 0);
      const deadline =
        now +
        Math.min(DEADLINE_SECONDS_PER_SNAPSHOT * snapshots, Math.round(maxDeadlineMinutes * 60));
      const priority = Math.min(
        Math.max(deadline - (await deadlineEpoch(queue, now)), 1),
        LOWEST_PRIORITY,
      );

      return await queue.addBulk(
        interleaveBrowsers(groups).map((group) => ({
          name: QueueName.SNAPSHOT_CAPTURE,
          data: { buildId, ...group, deadline },
          opts: { ...JOB_OPTIONS[QueueName.SNAPSHOT_CAPTURE], priority },
        })),
      );
    }

    const rounds = new Map<string, number>();
    const firstRound = policy === "round-robin" ? await currentRound(queue) : 0;
    const nextRound = (browser: string): number => {
      const round = rounds.get(browser) ?? firstRound;
      rounds.set(browser, round + 1);
      return round;
    };

    return await queue.addBulk(
      groups.map((group) => ({
        name: QueueName.SNAPSHOT_CAPTURE,
        data: { buildId, ...group },
        opts: {
          ...JOB_OPTIONS[QueueName.SNAPSHOT_CAPTURE],
          ...(policy === "round-robin" && {
            priority: Math.min(nextRound(group.browser), LOWEST_PRIORITY),
          }),
        },
      })),
    );
  } finally {
    await queue.close();
  }
};

// A retried group has already started, so it may have left a snapshot processing. Priority 0
// returns it to the wait list, which workers take before any prioritized group, as BullMQ already
// does for stalled jobs. Call it once the failed attempt has moved the job to its backoff.
export const runCaptureGroupRetryFirst = async (
  job: Job<CaptureGroupJobPayload>,
): Promise<void> => {
  if (!job.opts.priority) {
    return;
  }
  await job.changePriority({ priority: 0 });
};

export const enqueueDiff = (
  payload: DiffJobPayload,
  connection: RedisConnection,
): Promise<Job<DiffJobPayload>> =>
  enqueue(QueueName.SNAPSHOT_DIFF, payload, connection, { jobId: payload.diffId });

export const enqueueDiffs = async (
  payloads: DiffJobPayload[],
  connection: RedisConnection,
): Promise<void> => {
  if (payloads.length === 0) {
    return;
  }

  const queue = new Queue<DiffJobPayload, void, string, DiffJobPayload, void, string>(
    QueueName.SNAPSHOT_DIFF,
    queueOptions(connection),
  );
  try {
    await queue.addBulk(
      payloads.map((payload) => ({
        name: QueueName.SNAPSHOT_DIFF,
        data: payload,
        opts: { ...JOB_OPTIONS[QueueName.SNAPSHOT_DIFF], jobId: payload.diffId },
      })),
    );
  } finally {
    await queue.close();
  }
};

export const enqueueFinalize = (
  payload: FinalizeJobPayload,
  connection: RedisConnection,
): Promise<Job<FinalizeJobPayload>> =>
  enqueue(QueueName.BUILD_FINALIZE, payload, connection, { jobId: payload.buildId });

// Attempts a retry group has left when none of its retries fail, for a worker that shuts down.
const INTERRUPTED_RETRY_ATTEMPTS = 2;

const toRetriedFinalizeJobId = (buildId: string): string => `${buildId}-retried`;

/** Its own job id, so a finalize that is already running for the build doesn't swallow it. */
export const enqueueRetriedFinalize = (
  payload: FinalizeJobPayload,
  connection: RedisConnection,
): Promise<Job<FinalizeJobPayload>> =>
  enqueue(QueueName.BUILD_FINALIZE, payload, connection, {
    jobId: toRetriedFinalizeJobId(payload.buildId),
  });

export const enqueueSnapshotRetryGroups = async (
  buildId: string,
  groups: Omit<SnapshotRetryGroupJobPayload, "buildId">[],
  connection: RedisConnection,
): Promise<Job<SnapshotRetryGroupJobPayload>[]> => {
  const queue = new Queue<
    SnapshotRetryGroupJobPayload,
    void,
    string,
    SnapshotRetryGroupJobPayload,
    void,
    string
  >(QueueName.SNAPSHOT_RETRY, queueOptions(connection));

  try {
    return await queue.addBulk(
      groups.map((group) => ({
        name: QueueName.SNAPSHOT_RETRY,
        data: { buildId, ...group },
        opts: {
          ...JOB_OPTIONS[QueueName.SNAPSHOT_RETRY],
          // A retry that fails ends its attempt, and the next one takes the rest of the group.
          attempts: group.retryIds.length + INTERRUPTED_RETRY_ATTEMPTS,
        },
      })),
    );
  } finally {
    await queue.close();
  }
};

export const enqueuePurge = (
  payload: PurgeJobPayload,
  connection: RedisConnection,
): Promise<Job<PurgeJobPayload>> => enqueue(QueueName.BUILD_PURGE, payload, connection);

export const enqueueProjectPurge = (
  payload: ProjectPurgeJobPayload,
  connection: RedisConnection,
): Promise<Job<ProjectPurgeJobPayload>> =>
  enqueue(QueueName.PROJECT_PURGE, payload, connection, { jobId: payload.projectId });

export const enqueuePublishStatus = (
  payload: GitStatusPublishJobPayload,
  connection: RedisConnection,
): Promise<Job<GitStatusPublishJobPayload>> =>
  enqueue(QueueName.GIT_STATUS_PUBLISH, payload, connection, {
    deduplication: { id: payload.buildId, keepLastIfActive: true },
  });

export const enqueuePublishCommitStatus = (
  payload: GitCommitStatusPublishJobPayload,
  connection: RedisConnection,
): Promise<Job<GitCommitStatusPublishJobPayload>> =>
  enqueue(QueueName.GIT_COMMIT_STATUS_PUBLISH, payload, connection, {
    deduplication: {
      id: `${payload.organizationId}:${payload.commitSha}`,
      keepLastIfActive: true,
    },
  });

export const enqueuePurgeMany = async (
  payloads: PurgeJobPayload[],
  connection: RedisConnection,
): Promise<void> => {
  if (payloads.length === 0) {
    return;
  }

  const queue = new Queue<PurgeJobPayload, void, string, PurgeJobPayload, void, string>(
    QueueName.BUILD_PURGE,
    queueOptions(connection),
  );
  try {
    await queue.addBulk(
      payloads.map((payload) => ({
        name: QueueName.BUILD_PURGE,
        data: payload,
        opts: JOB_OPTIONS[QueueName.BUILD_PURGE],
      })),
    );
  } finally {
    await queue.close();
  }
};

export const enqueueFlakySnapshotDispatch = (
  connection: RedisConnection,
): Promise<Job<FlakySnapshotDispatchJobPayload>> =>
  enqueue(QueueName.FLAKY_SNAPSHOT_DISPATCH, {}, connection);

export const enqueueFlakySnapshotScanMany = async (
  payloads: FlakySnapshotScanJobPayload[],
  connection: RedisConnection,
): Promise<void> => {
  if (payloads.length === 0) {
    return;
  }

  const queue = new Queue<
    FlakySnapshotScanJobPayload,
    void,
    string,
    FlakySnapshotScanJobPayload,
    void,
    string
  >(QueueName.FLAKY_SNAPSHOT_SCAN, queueOptions(connection));
  try {
    await queue.addBulk(
      payloads.map((payload) => ({
        name: QueueName.FLAKY_SNAPSHOT_SCAN,
        data: payload,
        opts: {
          ...JOB_OPTIONS[QueueName.FLAKY_SNAPSHOT_SCAN],
          deduplication: { id: payload.projectId },
        },
      })),
    );
  } finally {
    await queue.close();
  }
};

const removeJob = async (job: Pick<Job, "id" | "remove">, queueName: string): Promise<void> => {
  try {
    await job.remove();
  } catch (err) {
    logger.debug({ err, jobId: job.id, queue: queueName }, "skipped removing in-flight job");
  }
};

const removeJobById = async (queue: Queue, jobId: string): Promise<void> => {
  const job = await queue.getJob(jobId);
  if (job) {
    await removeJob(job, queue.name);
  }
};

export type BuildJobIds = {
  buildId: string;
  diffIds: string[];
};

export type CanceledBuildJobs = BuildJobIds;

export const cancelBuildJobs = async (
  canceled: CanceledBuildJobs[],
  connection: RedisConnection,
): Promise<void> => {
  if (canceled.length === 0) {
    return;
  }

  const buildIds = new Set(canceled.map(({ buildId }) => buildId));

  const extractQueue = new Queue(QueueName.BUILD_EXTRACT, queueOptions(connection));
  const captureQueue = new Queue(QueueName.SNAPSHOT_CAPTURE, queueOptions(connection));
  const diffQueue = new Queue(QueueName.SNAPSHOT_DIFF, queueOptions(connection));
  const finalizeQueue = new Queue(QueueName.BUILD_FINALIZE, queueOptions(connection));

  try {
    await Promise.all([
      ...canceled.flatMap(({ buildId, diffIds }) => [
        removeJobById(extractQueue, buildId),
        removeJobById(finalizeQueue, buildId),
        ...diffIds.map((diffId) => removeJobById(diffQueue, diffId)),
      ]),
      captureQueue
        .getJobs(["waiting", "delayed", "prioritized"])
        .then((captureJobs) =>
          Promise.all(
            captureJobs
              .filter((job) => buildIds.has((job.data as CaptureGroupJobPayload).buildId))
              .map((job) => removeJob(job, captureQueue.name)),
          ),
        ),
    ]);
  } finally {
    await Promise.all([
      extractQueue.close(),
      captureQueue.close(),
      diffQueue.close(),
      finalizeQueue.close(),
    ]);
  }
};

const LIVE_JOB_STATES = [
  "waiting",
  "delayed",
  "prioritized",
  "active",
  "waiting-children",
] as const satisfies JobType[];

const isLiveState = (state: string): boolean =>
  (LIVE_JOB_STATES as readonly string[]).includes(state);

export const findBuildsWithLiveJobs = async (
  buildJobs: BuildJobIds[],
  connection: RedisConnection,
): Promise<Set<string>> => {
  const live = new Set<string>();
  if (buildJobs.length === 0) {
    return live;
  }

  const buildIds = new Set(buildJobs.map(({ buildId }) => buildId));
  const extractQueue = new Queue(QueueName.BUILD_EXTRACT, queueOptions(connection));
  const captureQueue = new Queue(QueueName.SNAPSHOT_CAPTURE, queueOptions(connection));
  const diffQueue = new Queue(QueueName.SNAPSHOT_DIFF, queueOptions(connection));
  const retryQueue = new Queue(QueueName.SNAPSHOT_RETRY, queueOptions(connection));
  const finalizeQueue = new Queue(QueueName.BUILD_FINALIZE, queueOptions(connection));

  try {
    // Group job ids aren't the build's, so find them by payload.
    for (const job of [
      ...(await captureQueue.getJobs([...LIVE_JOB_STATES])),
      ...(await retryQueue.getJobs([...LIVE_JOB_STATES])),
    ]) {
      const { buildId } = job.data as CaptureGroupJobPayload | SnapshotRetryGroupJobPayload;
      if (buildIds.has(buildId)) {
        live.add(buildId);
      }
    }

    for (const { buildId, diffIds } of buildJobs) {
      if (live.has(buildId)) {
        continue;
      }
      const states = await Promise.all([
        extractQueue.getJobState(buildId),
        finalizeQueue.getJobState(buildId),
        finalizeQueue.getJobState(toRetriedFinalizeJobId(buildId)),
        ...diffIds.map((diffId) => diffQueue.getJobState(diffId)),
      ]);
      if (states.some(isLiveState)) {
        live.add(buildId);
      }
    }
  } finally {
    await Promise.all([
      extractQueue.close(),
      captureQueue.close(),
      diffQueue.close(),
      retryQueue.close(),
      finalizeQueue.close(),
    ]);
  }

  return live;
};

const PURGE_DISPATCH_JOB_ID = "build-purge-dispatch";

export const schedulePurge = async (connection: RedisConnection): Promise<void> => {
  const queue = new Queue<PurgeDispatchJobPayload>(
    QueueName.BUILD_PURGE_DISPATCH,
    queueOptions(connection),
  );
  try {
    await queue.upsertJobScheduler(
      PURGE_DISPATCH_JOB_ID,
      { pattern: "0 3 * * *" },
      {
        name: QueueName.BUILD_PURGE_DISPATCH,
        data: {},
        opts: JOB_OPTIONS[QueueName.BUILD_PURGE_DISPATCH],
      },
    );
  } finally {
    await queue.close();
  }
};

export const setPurgeConcurrency = async (
  connection: RedisConnection,
  concurrency: number,
): Promise<void> => {
  const queue = new Queue<PurgeJobPayload>(QueueName.BUILD_PURGE, queueOptions(connection));
  try {
    await queue.setGlobalConcurrency(concurrency);
  } finally {
    await queue.close();
  }
};

const REAPER_JOB_ID = "build-reaper";

export const scheduleReaper = async (connection: RedisConnection): Promise<void> => {
  const queue = new Queue<ReaperJobPayload>(QueueName.BUILD_REAPER, queueOptions(connection));
  try {
    await queue.upsertJobScheduler(
      REAPER_JOB_ID,
      { pattern: "*/30 * * * *" },
      { name: QueueName.BUILD_REAPER, data: {}, opts: JOB_OPTIONS[QueueName.BUILD_REAPER] },
    );
  } finally {
    await queue.close();
  }
};

const STACKED_BUILD_JOB_ID = "stacked-build";
const STACKED_BUILD_INTERVAL_MS = 10_000;

export const scheduleStackedBuilds = async (connection: RedisConnection): Promise<void> => {
  const queue = new Queue<StackedBuildJobPayload>(
    QueueName.STACKED_BUILD,
    queueOptions(connection),
  );
  try {
    await queue.setGlobalConcurrency(1);
    await queue.upsertJobScheduler(
      STACKED_BUILD_JOB_ID,
      { every: STACKED_BUILD_INTERVAL_MS },
      { name: QueueName.STACKED_BUILD, data: {}, opts: JOB_OPTIONS[QueueName.STACKED_BUILD] },
    );
  } finally {
    await queue.close();
  }
};

const JOB_SCHEDULERS = {
  flaky_detection: {
    queueName: QueueName.FLAKY_SNAPSHOT_DISPATCH,
    schedulerId: "flaky-snapshot-dispatch",
  },
} as const satisfies Record<JobName, { queueName: QueueName; schedulerId: string }>;

// The work a job's dispatch fans out to, so the job counts as running until it is done.
const JOB_WORK_QUEUES = {
  flaky_detection: [QueueName.FLAKY_SNAPSHOT_SCAN],
} as const satisfies Record<JobName, readonly QueueName[]>;

const countJobs = async (
  connection: RedisConnection,
  queueName: QueueName,
  types: JobType[],
): Promise<number> => {
  const queue = new Queue(queueName, queueOptions(connection));
  try {
    const counts = await queue.getJobCounts(...types);
    return Object.values(counts).reduce((sum, count) => sum + count, 0);
  } finally {
    await queue.close();
  }
};

export const QUEUE_JOB_STATES = [
  "waiting",
  "prioritized",
  "delayed",
  "active",
  "waiting-children",
  "failed",
] as const satisfies JobType[];

export type QueueJobCount = {
  queue: QueueName;
  state: (typeof QUEUE_JOB_STATES)[number];
  count: number;
};

export const countQueueJobs = async (connection: RedisConnection): Promise<QueueJobCount[]> => {
  const queues = Object.values(QueueName).map(
    (name) => [name, new Queue(name, queueOptions(connection))] as const,
  );
  try {
    const counts = await Promise.all(
      queues.map(([, queue]) => queue.getJobCounts(...QUEUE_JOB_STATES)),
    );
    return queues.flatMap(([queue], index) =>
      QUEUE_JOB_STATES.map((state) => ({ queue, state, count: counts[index]![state] ?? 0 })),
    );
  } finally {
    await Promise.all(queues.map(([, queue]) => queue.close()));
  }
};

export const isJobRunning = async (connection: RedisConnection, job: JobName): Promise<boolean> => {
  const counts = await Promise.all([
    // The scheduler parks its next run as a delayed job, so only waiting or active dispatches count.
    countJobs(connection, JOB_SCHEDULERS[job].queueName, ["waiting", "active", "prioritized"]),
    // A delayed work job is a retry waiting on its backoff.
    ...JOB_WORK_QUEUES[job].map((queueName) =>
      countJobs(connection, queueName, ["waiting", "active", "prioritized", "delayed"]),
    ),
  ]);
  return counts.some((count) => count > 0);
};

export const getJobNextRunAt = async (
  connection: RedisConnection,
  job: JobName,
): Promise<Date | null> => {
  const { queueName, schedulerId } = JOB_SCHEDULERS[job];
  const queue = new Queue(queueName, queueOptions(connection));
  try {
    const scheduler = await queue.getJobScheduler(schedulerId);
    return scheduler?.next ? new Date(scheduler.next) : null;
  } finally {
    await queue.close();
  }
};

export const scheduleJob = async (
  connection: RedisConnection,
  job: JobName,
  pattern: string | null,
): Promise<void> => {
  const { queueName, schedulerId } = JOB_SCHEDULERS[job];
  const queue = new Queue<FlakySnapshotDispatchJobPayload>(queueName, queueOptions(connection));
  try {
    if (!pattern) {
      await queue.removeJobScheduler(schedulerId);
      return;
    }

    await queue.upsertJobScheduler(
      schedulerId,
      { pattern },
      { name: queueName, data: {}, opts: JOB_OPTIONS[queueName] },
    );
  } finally {
    await queue.close();
  }
};
