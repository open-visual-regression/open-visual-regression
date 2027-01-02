import type { Job } from "bullmq";

import type { JobName } from "@ovr/db/schema";

import {
  publishBuildStatusEvent as publishBuildStatusEventCmd,
  type BuildStatusEvent,
} from "./events";
import {
  cancelBuildJobs as cancelBuildJobsJob,
  countQueueJobs as countQueueJobsCmd,
  enqueueCaptureGroup as enqueueCaptureGroupJob,
  enqueueCaptureGroups as enqueueCaptureGroupsJob,
  enqueueDiff as enqueueDiffJob,
  enqueueDiffs as enqueueDiffsJob,
  enqueueExtract as enqueueExtractJob,
  enqueueFinalize as enqueueFinalizeJob,
  enqueueFlakySnapshotDispatch as enqueueFlakySnapshotDispatchJob,
  enqueueFlakySnapshotScanMany as enqueueFlakySnapshotScanManyJob,
  enqueuePublishStatus as enqueuePublishStatusJob,
  enqueuePublishCommitStatus as enqueuePublishCommitStatusJob,
  enqueueProjectPurge as enqueueProjectPurgeJob,
  enqueuePurge as enqueuePurgeJob,
  enqueuePurgeMany as enqueuePurgeManyJob,
  enqueueRetriedFinalize as enqueueRetriedFinalizeJob,
  enqueueSnapshotRetryGroups as enqueueSnapshotRetryGroupsJob,
  findBuildsWithLiveJobs as findBuildsWithLiveJobsCmd,
  getJobNextRunAt as getJobNextRunAtCmd,
  isJobRunning as isJobRunningCmd,
  scheduleJob as scheduleJobCmd,
  type BuildJobIds,
  type CanceledBuildJobs,
  type CaptureGroupJobPayload,
  type DiffJobPayload,
  type ExtractJobPayload,
  type FinalizeJobPayload,
  type FlakySnapshotDispatchJobPayload,
  type FlakySnapshotScanJobPayload,
  type GitStatusPublishJobPayload,
  type GitCommitStatusPublishJobPayload,
  type ProjectPurgeJobPayload,
  type PurgeJobPayload,
  type QueueJobCount,
  type SnapshotRetryGroupJobPayload,
  buildRedisConnection,
  captureMaxDeadlineMinutesSchema,
  captureQueuePolicySchema,
  waitForConnection,
} from "./index";

const QUEUE_TIMEOUT_MS = 5_000;

const connection = buildRedisConnection(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
  lazyConnect: true,
  commandTimeout: QUEUE_TIMEOUT_MS,
});

const whenConnected = async <T>(send: () => Promise<T>): Promise<T> => {
  await waitForConnection(connection, QUEUE_TIMEOUT_MS);
  return send();
};

export const enqueueExtract = (payload: ExtractJobPayload): Promise<Job<ExtractJobPayload>> =>
  whenConnected(() => enqueueExtractJob(payload, connection));

export const enqueueCaptureGroup = (
  payload: CaptureGroupJobPayload,
): Promise<Job<CaptureGroupJobPayload>> =>
  whenConnected(() => enqueueCaptureGroupJob(payload, connection));

export const enqueueCaptureGroups = (
  buildId: string,
  groups: Omit<CaptureGroupJobPayload, "buildId">[],
): Promise<Job<CaptureGroupJobPayload>[]> =>
  whenConnected(() =>
    enqueueCaptureGroupsJob(
      buildId,
      groups,
      connection,
      captureQueuePolicySchema.parse(process.env.OVR_CAPTURE_QUEUE_POLICY),
      captureMaxDeadlineMinutesSchema.parse(process.env.OVR_CAPTURE_QUEUE_MAX_DEADLINE_MINUTES),
    ),
  );

export const enqueueDiff = (payload: DiffJobPayload): Promise<Job<DiffJobPayload>> =>
  whenConnected(() => enqueueDiffJob(payload, connection));

export const enqueueDiffs = (payloads: DiffJobPayload[]): Promise<void> =>
  whenConnected(() => enqueueDiffsJob(payloads, connection));

export const enqueueFinalize = (payload: FinalizeJobPayload): Promise<Job<FinalizeJobPayload>> =>
  whenConnected(() => enqueueFinalizeJob(payload, connection));

export const enqueueRetriedFinalize = (
  payload: FinalizeJobPayload,
): Promise<Job<FinalizeJobPayload>> =>
  whenConnected(() => enqueueRetriedFinalizeJob(payload, connection));

export const enqueueSnapshotRetryGroups = (
  buildId: string,
  groups: Omit<SnapshotRetryGroupJobPayload, "buildId">[],
): Promise<Job<SnapshotRetryGroupJobPayload>[]> =>
  whenConnected(() => enqueueSnapshotRetryGroupsJob(buildId, groups, connection));

export const enqueuePurge = (payload: PurgeJobPayload): Promise<Job<PurgeJobPayload>> =>
  whenConnected(() => enqueuePurgeJob(payload, connection));

export const enqueueProjectPurge = (
  payload: ProjectPurgeJobPayload,
): Promise<Job<ProjectPurgeJobPayload>> =>
  whenConnected(() => enqueueProjectPurgeJob(payload, connection));

export const enqueuePublishStatus = (
  payload: GitStatusPublishJobPayload,
): Promise<Job<GitStatusPublishJobPayload>> =>
  whenConnected(() => enqueuePublishStatusJob(payload, connection));

export const enqueuePublishCommitStatus = (
  payload: GitCommitStatusPublishJobPayload,
): Promise<Job<GitCommitStatusPublishJobPayload>> =>
  whenConnected(() => enqueuePublishCommitStatusJob(payload, connection));

export const publishBuildStatusEvent = (event: BuildStatusEvent): Promise<void> =>
  whenConnected(() => publishBuildStatusEventCmd(event, connection));

export const enqueuePurgeMany = (payloads: PurgeJobPayload[]): Promise<void> =>
  whenConnected(() => enqueuePurgeManyJob(payloads, connection));

export const enqueueFlakySnapshotDispatch = (): Promise<Job<FlakySnapshotDispatchJobPayload>> =>
  whenConnected(() => enqueueFlakySnapshotDispatchJob(connection));

export const enqueueFlakySnapshotScanMany = (
  payloads: FlakySnapshotScanJobPayload[],
): Promise<void> => whenConnected(() => enqueueFlakySnapshotScanManyJob(payloads, connection));

export const cancelBuildJobs = (canceled: CanceledBuildJobs[]): Promise<void> =>
  whenConnected(() => cancelBuildJobsJob(canceled, connection));

export const findBuildsWithLiveJobs = (buildJobs: BuildJobIds[]): Promise<Set<string>> =>
  whenConnected(() => findBuildsWithLiveJobsCmd(buildJobs, connection));

export const scheduleJob = (job: JobName, pattern: string | null): Promise<void> =>
  whenConnected(() => scheduleJobCmd(connection, job, pattern));

export const isJobRunning = (job: JobName): Promise<boolean> =>
  whenConnected(() => isJobRunningCmd(connection, job));

export const countQueueJobs = (): Promise<QueueJobCount[]> =>
  whenConnected(() => countQueueJobsCmd(connection));

export const getJobNextRunAt = (job: JobName): Promise<Date | null> =>
  whenConnected(() => getJobNextRunAtCmd(connection, job));
