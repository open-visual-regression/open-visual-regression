import { failRetries, finalizeRetriedBuild, retryBuildGroup } from "@ovr/capture/snapshotRetries";
import type { SnapshotRetryGroupJobPayload } from "@ovr/queue";

type SnapshotRetryGroupJob = { data: SnapshotRetryGroupJobPayload };

export const createRun =
  (shutdownSignal: AbortSignal) =>
  async (job: SnapshotRetryGroupJob): Promise<void> => {
    await retryBuildGroup(job.data.buildId, job.data.browser, job.data.retryIds, {
      shutdownSignal,
      externalRequestAllowlist: job.data.externalRequestAllowlist,
      deviceScaleFactor: job.data.deviceScaleFactor,
    });
    await finalizeRetriedBuild(job.data.buildId);
  };

export const failed = async (job: SnapshotRetryGroupJob): Promise<void> => {
  await failRetries(job.data.retryIds);
  await finalizeRetriedBuild(job.data.buildId);
};
