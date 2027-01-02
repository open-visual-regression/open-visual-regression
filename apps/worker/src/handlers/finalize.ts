import { z } from "zod";

import { failBuild, finalizeBuild } from "@ovr/builds/builds";
import { retryChangedSnapshots } from "@ovr/builds/snapshotRetries";
import { dbClient } from "@ovr/db/client";
import type { FinalizeJobPayload } from "@ovr/queue";

const DEFAULT_RETRY_MAX_PERCENT = 10;

const getRetryMaxPercent = (): number =>
  z.coerce
    .number()
    .min(0)
    .max(100)
    .catch(DEFAULT_RETRY_MAX_PERCENT)
    .parse(process.env.OVR_SNAPSHOT_RETRY_MAX_PERCENT || undefined);

type FinalizeJob = { data: FinalizeJobPayload };

export const run = async (job: FinalizeJob): Promise<void> => {
  // A snapshot rebuilt after this job was queued still has work left, and finishing it queues
  // another finalize, so this one would only settle the build too early.
  if (await dbClient.diffs.hasPendingForBuild(job.data.buildId)) {
    return;
  }

  if (await retryChangedSnapshots(job.data.buildId, getRetryMaxPercent())) {
    return;
  }

  await finalizeBuild(job.data.buildId);
};

export const failed = async (job: FinalizeJob, error?: Error): Promise<void> => {
  await failBuild(job.data.buildId, error?.message, "finalize_failed");
};
