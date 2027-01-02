import type { BuildType, SnapshotRetryResult } from "@ovr/db/schema";
import { createCounter, createHistogram, DURATION_BUCKETS_SECONDS } from "@ovr/metrics";

export type BuildTrigger = "upload" | "rebuild";

export type FinishedBuildStatus = "success" | "error" | "canceled";

export type BuildFinishReason =
  | "finalized"
  | "canceled"
  | "superseded"
  | "timed_out"
  | "extract_failed"
  | "finalize_failed"
  | "enqueue_failed";

export type BuildSize = "under_100" | "100_to_499" | "500_to_999" | "1000_or_more";

export const toBuildSize = (snapshots: number): BuildSize => {
  if (snapshots < 100) {
    return "under_100";
  }
  if (snapshots < 500) {
    return "100_to_499";
  }
  return snapshots < 1000 ? "500_to_999" : "1000_or_more";
};

export const buildsCreated = createCounter<{ build_type: BuildType; trigger: BuildTrigger }>(
  "ovr.builds.created",
  { description: "Builds created, from an upload or a rebuild of an earlier build." },
);

export const snapshotsRebuilt = createCounter<{ build_type: BuildType }>("ovr.snapshots.rebuilt", {
  description: "Snapshots someone asked to capture again in an existing build.",
});

export const buildsFinished = createCounter<{
  processing_status: FinishedBuildStatus;
  reason: BuildFinishReason;
}>("ovr.builds.finished", {
  description: "Builds that stopped processing, by final status and why.",
});

export const buildDuration = createHistogram<{
  processing_status: FinishedBuildStatus;
  size: BuildSize;
}>("ovr.build.duration.seconds", {
  description: "Time from a build's creation until it finalized, by size.",
  unit: "s",
  buckets: DURATION_BUCKETS_SECONDS,
});

export const snapshotsRetried = createCounter<{ result: SnapshotRetryResult }>(
  "ovr.snapshots.retried",
  { description: "Changed snapshots taken a second time, by result." },
);

export const buildCaptureWait = createHistogram<{ size: BuildSize }>(
  "ovr.build.capture.wait.seconds",
  {
    description: "Time from a build's snapshots being queued until the first started capturing.",
    unit: "s",
    buckets: DURATION_BUCKETS_SECONDS,
  },
);
