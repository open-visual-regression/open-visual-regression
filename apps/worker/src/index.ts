import "./env";
import { Worker, type Job } from "bullmq";
import { z } from "zod";

import { scheduleFlakyDetection } from "@ovr/builds/flakiness";
import { observeDatabasePool } from "@ovr/db/metrics";
import { assertGitHubAppConfig } from "@ovr/git-status/githubApp/config";
import { createLogger } from "@ovr/logger";
import { startMetrics } from "@ovr/metrics/server";
import {
  QueueName,
  buildRedisConnection,
  queueOptions,
  runCaptureGroupRetryFirst,
  scheduleStackedBuilds,
  scheduleReaper,
  schedulePurge,
  setPurgeConcurrency,
} from "@ovr/queue";

import * as capture from "./handlers/capture";
import * as diff from "./handlers/diff";
import * as extract from "./handlers/extract";
import * as finalize from "./handlers/finalize";
import * as flakySnapshotDispatch from "./handlers/flakySnapshotDispatch";
import * as flakySnapshotScan from "./handlers/flakySnapshotScan";
import * as projectPurge from "./handlers/projectPurge";
import * as publishCommitStatus from "./handlers/publishCommitStatus";
import * as publishStatus from "./handlers/publishStatus";
import * as purge from "./handlers/purge";
import * as purgeDispatch from "./handlers/purgeDispatch";
import * as reaper from "./handlers/reaper";
import * as snapshotRetry from "./handlers/snapshotRetry";
import * as stackedBuild from "./handlers/stackedBuild";
import { isFinalAttempt } from "./lib/attempts";
import { startBrowserSweep } from "./lib/browserSweep";
import { createCaptureSlots } from "./lib/captureSlots";
import { logJobFailure } from "./lib/jobFailureLog";
import { observeJobs } from "./lib/jobMetrics";
import { observeBrowserProcesses, startMemoryReports } from "./lib/memoryReport";
import { APP_VERSION } from "./lib/version";

const logger = createLogger("worker");

assertGitHubAppConfig();

const metrics = await startMetrics({ serviceName: "ovr-worker", serviceVersion: APP_VERSION });

const connection = buildRedisConnection(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});
const options = queueOptions(connection);

const CAPTURE_GROUP_CONCURRENCY = z.coerce
  .number()
  .int()
  .positive()
  .catch(2)
  .parse(process.env.OVR_CAPTURE_GROUP_CONCURRENCY);

const DIFF_CONCURRENCY = z.coerce
  .number()
  .int()
  .positive()
  .catch(4)
  .parse(process.env.OVR_DIFF_CONCURRENCY);

// Not a job-runtime cap — BullMQ renews this lock while the worker is alive.
const CAPTURE_LOCK_DURATION_MS = z.coerce
  .number()
  .int()
  .positive()
  .catch(120_000)
  .parse(process.env.OVR_CAPTURE_LOCK_DURATION_MS);

// 0 turns the periodic "worker memory" log line off.
const MEMORY_LOG_INTERVAL_MS = z.coerce
  .number()
  .int()
  .nonnegative()
  .catch(60_000)
  .parse(process.env.OVR_MEMORY_LOG_INTERVAL_MS);

const BROWSER_SWEEP_INTERVAL_MS = 60_000;

// Across all workers, not per worker.
const PURGE_CONCURRENCY = z.coerce
  .number()
  .int()
  .positive()
  .catch(1)
  .parse(process.env.OVR_PURGE_CONCURRENCY);

const shutdown = new AbortController();
const browserSweep = startBrowserSweep(logger, BROWSER_SWEEP_INTERVAL_MS);
const captureSlots = createCaptureSlots(CAPTURE_GROUP_CONCURRENCY);

const extractWorker = new Worker(QueueName.BUILD_EXTRACT, browserSweep.track(extract.run), options);
const captureWorker = new Worker(
  QueueName.SNAPSHOT_CAPTURE,
  captureSlots.track(browserSweep.track(capture.createRun(shutdown.signal))),
  {
    ...options,
    concurrency: CAPTURE_GROUP_CONCURRENCY,
    lockDuration: CAPTURE_LOCK_DURATION_MS,
  },
);
const diffWorker = new Worker(QueueName.SNAPSHOT_DIFF, diff.run, {
  ...options,
  concurrency: DIFF_CONCURRENCY,
});
const snapshotRetryWorker = new Worker(
  QueueName.SNAPSHOT_RETRY,
  browserSweep.track(snapshotRetry.createRun(shutdown.signal)),
  { ...options, lockDuration: CAPTURE_LOCK_DURATION_MS },
);
const finalizeWorker = new Worker(QueueName.BUILD_FINALIZE, finalize.run, options);
const purgeDispatchWorker = new Worker(QueueName.BUILD_PURGE_DISPATCH, purgeDispatch.run, options);
const purgeWorker = new Worker(QueueName.BUILD_PURGE, purge.run, options);
const projectPurgeWorker = new Worker(QueueName.PROJECT_PURGE, projectPurge.run, options);
const reaperWorker = new Worker(QueueName.BUILD_REAPER, reaper.run, options);
const stackedBuildWorker = new Worker(QueueName.STACKED_BUILD, stackedBuild.run, options);
const publishStatusWorker = new Worker(QueueName.GIT_STATUS_PUBLISH, publishStatus.run, options);
const publishCommitStatusWorker = new Worker(
  QueueName.GIT_COMMIT_STATUS_PUBLISH,
  publishCommitStatus.run,
  options,
);
const flakySnapshotDispatchWorker = new Worker(
  QueueName.FLAKY_SNAPSHOT_DISPATCH,
  flakySnapshotDispatch.run,
  options,
);
const flakySnapshotScanWorker = new Worker(
  QueueName.FLAKY_SNAPSHOT_SCAN,
  flakySnapshotScan.run,
  options,
);

const guard =
  <T>(fn: (job: { data: T }, error: Error) => Promise<void>) =>
  (job: Job<T> | undefined, error: Error) => {
    if (!job) {
      return;
    }
    logJobFailure(logger, job, error);
    if (!isFinalAttempt(job)) {
      return;
    }
    fn(job, error).catch((handlerError: unknown) => {
      logger.error({ err: handlerError }, "error while handling job failure");
    });
  };

extractWorker.on("failed", guard(extract.failed));
captureWorker.on("failed", guard(capture.failed));
captureWorker.on("failed", (job) => {
  if (!job || isFinalAttempt(job)) {
    return;
  }
  runCaptureGroupRetryFirst(job).catch((error: unknown) => {
    logger.error(
      { err: error, jobId: job.id },
      "failed to move a capture group retry to the front",
    );
  });
});
diffWorker.on("failed", guard(diff.failed));
snapshotRetryWorker.on("failed", guard(snapshotRetry.failed));
finalizeWorker.on("failed", guard(finalize.failed));
purgeDispatchWorker.on("failed", guard(purgeDispatch.failed));
purgeWorker.on("failed", guard(purge.failed));
projectPurgeWorker.on("failed", guard(projectPurge.failed));
reaperWorker.on("failed", guard(reaper.failed));
stackedBuildWorker.on("failed", guard(stackedBuild.failed));
publishStatusWorker.on("failed", guard(publishStatus.failed));
publishCommitStatusWorker.on("failed", guard(publishCommitStatus.failed));
flakySnapshotDispatchWorker.on("failed", guard(flakySnapshotDispatch.failed));
flakySnapshotScanWorker.on("failed", guard(flakySnapshotScan.failed));

const workers = [
  extractWorker,
  captureWorker,
  diffWorker,
  snapshotRetryWorker,
  finalizeWorker,
  purgeDispatchWorker,
  purgeWorker,
  projectPurgeWorker,
  reaperWorker,
  stackedBuildWorker,
  publishStatusWorker,
  publishCommitStatusWorker,
  flakySnapshotDispatchWorker,
  flakySnapshotScanWorker,
];

for (const worker of [
  extractWorker,
  captureWorker,
  diffWorker,
  snapshotRetryWorker,
  finalizeWorker,
]) {
  worker.on("active", (job) => {
    logger.info(
      {
        jobId: job.id,
        queue: worker.name,
        attempt: job.attemptsStarted,
        queuedMs: Date.now() - job.timestamp - (job.opts.delay ?? 0),
      },
      "job started",
    );
  });
}

for (const worker of workers) {
  observeJobs(worker);
  worker.on("error", (err) => {
    logger.error({ err, queue: worker.name }, "worker error");
  });
  worker.on("stalled", (jobId, prev) => {
    logger.warn({ jobId, queue: worker.name, prev }, "job stalled and will run again");
  });
}

if (metrics) {
  observeBrowserProcesses();
  captureSlots.observe();
  observeDatabasePool("worker");
}

if (MEMORY_LOG_INTERVAL_MS > 0) {
  startMemoryReports(logger, MEMORY_LOG_INTERVAL_MS);
}

try {
  await schedulePurge(connection);
} catch (error) {
  logger.error({ err: error }, "failed to schedule the daily purge dispatch job");
}

try {
  await setPurgeConcurrency(connection, PURGE_CONCURRENCY);
} catch (error) {
  logger.error({ err: error }, "failed to set the purge concurrency");
}

try {
  await scheduleReaper(connection);
} catch (error) {
  logger.error({ err: error }, "failed to schedule the build reaper job");
}

try {
  await scheduleStackedBuilds(connection);
} catch (error) {
  logger.error({ err: error }, "failed to schedule the stacked build job");
}

try {
  await scheduleFlakyDetection(connection);
} catch (error) {
  logger.error({ err: error }, "failed to schedule the flaky snapshot dispatch job");
}

const onShutdown = async (): Promise<void> => {
  if (shutdown.signal.aborted) {
    return;
  }

  shutdown.abort();
  await Promise.all(workers.map((worker) => worker.close()));
  await metrics?.shutdown();
  process.exit(0);
};

process.on("SIGTERM", () => void onShutdown());
process.on("SIGINT", () => void onShutdown());
