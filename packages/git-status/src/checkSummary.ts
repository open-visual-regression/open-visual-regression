import type { SnapshotDisplayStatusCounts } from "@ovr/db/repository/snapshots";
import type { BuildProcessingStatus } from "@ovr/db/schema";

import type { MappedStatus } from "./publisher";

export type SnapshotTotals = {
  total: number;
  changed: number;
  errors: number;
};

// Votes move a snapshot between needs review, approved and rejected, so these totals stay the
// same while a build is reviewed and the check doesn't need republishing for each vote.
export const toSnapshotTotals = (counts: SnapshotDisplayStatusCounts): SnapshotTotals => ({
  total: Object.values(counts).reduce((sum, count) => sum + count, 0),
  changed: counts.needs_review + counts.approved + counts.rejected,
  errors: counts.error,
});

export const sumSnapshotTotals = (totals: SnapshotTotals[]): SnapshotTotals =>
  totals.reduce(
    (sum, next) => ({
      total: sum.total + next.total,
      changed: sum.changed + next.changed,
      errors: sum.errors + next.errors,
    }),
    { total: 0, changed: 0, errors: 0 },
  );

type CapturingBuild = { processingStatus: BuildProcessingStatus };

// Totals are partial until a build's snapshots are captured.
export const isCapturing = ({ processingStatus }: CapturingBuild) =>
  processingStatus === "queued" || processingStatus === "processing";

export type BuildSummary = {
  projectName: string;
  status: MappedStatus;
  // Null while the build is still being captured, when the totals would be partial.
  totals: SnapshotTotals | null;
  url: string;
};

// What a check reports beyond its status, for providers that can show more than a description.
export type CheckSummary = {
  url: string;
  totals: SnapshotTotals | null;
  builds: BuildSummary[];
};
