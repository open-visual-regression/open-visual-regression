import type { StackedBuildFallbackReason } from "@ovr/db/schema";
import { createCounter, createHistogram, DURATION_BUCKETS_SECONDS } from "@ovr/metrics";

export type DiffResult =
  | "unchanged"
  | "changed"
  // No baseline yet.
  | "new"
  // The snapshot was captured, but its target failed, so pixels were not compared.
  | "render_error"
  // The snapshot failed to capture, so there was nothing to compare.
  | "error";

export type CaptureOutcome =
  | "success"
  // Captured, but the target itself failed (e.g. a scripted interaction threw).
  | "render_error"
  // Capture itself failed (timeout, browser crash, upload).
  | "error";

export const snapshotsCaptured = createCounter<{ browser: string; outcome: CaptureOutcome }>(
  "ovr.snapshots.captured",
  { description: "Snapshots whose capture finished, by browser and outcome." },
);

export const snapshotCaptureDuration = createHistogram<{ browser: string }>(
  "ovr.snapshot.capture.duration.seconds",
  {
    description: "Time to render, settle, screenshot, and upload one snapshot.",
    unit: "s",
    buckets: DURATION_BUCKETS_SECONDS,
  },
);

export type CapturePhase = "boot" | "render" | "settle" | "wait" | "screenshot" | "upload";

export const snapshotCapturePhaseDuration = createHistogram<{
  browser: string;
  phase: CapturePhase;
}>("ovr.snapshot.capture.phase.duration.seconds", {
  description: "Time each phase of a successful snapshot capture took.",
  unit: "s",
  buckets: DURATION_BUCKETS_SECONDS,
});

// `timed_out`: work was still pending when the settle budget ran out.
export const snapshotsSettled = createCounter<{ outcome: "quiet" | "timed_out" }>(
  "ovr.snapshots.settled",
  { description: "Snapshots that finished settling, by whether the page went quiet." },
);

export const capturePageBootDuration = createHistogram<{ browser: string }>(
  "ovr.capture.page.boot.duration.seconds",
  {
    description: "Time to load Storybook in a capture page.",
    unit: "s",
    buckets: DURATION_BUCKETS_SECONDS,
  },
);

export const snapshotsCreated = createCounter<{ status: "queued" | "skipped" }>(
  "ovr.snapshots.created",
  { description: "Snapshots builds created, by whether they will be captured or skipped." },
);

export const requestsAbandoned = createCounter("ovr.capture.requests.abandoned", {
  description: "Requests capture stopped waiting for because they never finished.",
});

export const browserRelaunches = createCounter<{ browser: string; reason: "timeout" | "closed" }>(
  "ovr.capture.browser.relaunches",
  { description: "Capture browsers relaunched mid-group after a timeout or an unexpected close." },
);

export const diffsCompared = createCounter<{ result: DiffResult }>("ovr.diffs.compared", {
  description: "Snapshots compared against their baseline, by result.",
});

export type StackedBuildOutcome = "compared" | StackedBuildFallbackReason;

export const stackedBuildsResolved = createCounter<{ outcome: StackedBuildOutcome }>(
  "ovr.stacked.builds.resolved",
  {
    description:
      "Stacked builds, by whether they were compared with the parent build or why they weren't.",
  },
);

export const stackedBuildWait = createHistogram<{ outcome: StackedBuildOutcome }>(
  "ovr.stacked.build.wait.seconds",
  {
    description:
      "Time from a stacked build's creation until the build to compare it with was chosen.",
    unit: "s",
    buckets: DURATION_BUCKETS_SECONDS,
  },
);
