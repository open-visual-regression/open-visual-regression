import { captureBuildGroup, enqueueSnapshotDiff } from "@ovr/capture/snapshots";
import { dbClient } from "@ovr/db/client";
import type { CaptureGroupJobPayload } from "@ovr/queue";

type CaptureGroupJob = { data: CaptureGroupJobPayload; timestamp?: number };

export const createRun =
  (shutdownSignal: AbortSignal) =>
  async (job: CaptureGroupJob): Promise<void> => {
    await captureBuildGroup(job.data.buildId, job.data.browser, job.data.snapshotIds, {
      shutdownSignal,
      externalRequestAllowlist: job.data.externalRequestAllowlist,
      deviceScaleFactor: job.data.deviceScaleFactor,
      queuedAt: job.timestamp,
    });
  };

export const failed = async (job: CaptureGroupJob, error: Error): Promise<void> => {
  const reason = error.cause instanceof Error ? error.cause : error;

  for (const snapshotId of job.data.snapshotIds) {
    const snapshot = await dbClient.snapshots.findById(snapshotId);
    if (snapshot?.status === "canceled") {
      continue;
    }

    if (snapshot?.status !== "success") {
      await dbClient.snapshotLogs.createMany({
        values: [{ snapshotId, level: "error", message: reason.message }],
      });
      await dbClient.snapshots.markErrored(snapshotId, reason.message);
    }
    await enqueueSnapshotDiff(snapshotId);
  }
};
