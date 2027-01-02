import type { FlakyRetry, SnapshotFlag, SnapshotFlagDetail } from "@ovr/api/contracts/snapshots";
import type { FlakySnapshotDbSchema } from "@ovr/db/repository/flakySnapshots";
import type { SnapshotRetryDbSchema } from "@ovr/db/repository/snapshotRetries";

export type SnapshotFlagFields = {
  isFlaky: boolean;
  hasUncaughtPageError: boolean;
  isNew: boolean;
};

export type SnapshotFlagDetailFields = {
  flakySnapshot: FlakySnapshotDbSchema | undefined;
  flakyRetry: FlakyRetry | null;
  hasUncaughtPageError: boolean;
};

export const getSnapshotFlags = ({
  isFlaky,
  hasUncaughtPageError,
  isNew,
}: SnapshotFlagFields): SnapshotFlag[] => {
  const flags: SnapshotFlag[] = [];

  if (isNew) {
    flags.push("new");
  }

  if (isFlaky) {
    flags.push("flaky");
  }

  if (hasUncaughtPageError) {
    flags.push("warning");
  }

  return flags;
};

export const toFlakyRetry = (retry: SnapshotRetryDbSchema | undefined): FlakyRetry | null =>
  retry?.result === "flaked" || retry?.result === "unstable" ? { result: retry.result } : null;

export const getSnapshotFlagDetails = ({
  flakySnapshot,
  flakyRetry,
  hasUncaughtPageError,
}: SnapshotFlagDetailFields): SnapshotFlagDetail[] => {
  const flags: SnapshotFlagDetail[] = [];

  if (flakySnapshot || flakyRetry) {
    flags.push({
      flag: "flaky",
      detection: flakySnapshot
        ? {
            sampleCount: flakySnapshot.sampleCount,
            changeCount: flakySnapshot.changeCount,
            revertCount: flakySnapshot.revertCount,
            sameCommitMismatchCount: flakySnapshot.sameCommitMismatchCount,
          }
        : null,
      retry: flakyRetry,
      matchesEarlierVariant: false,
    });
  }

  if (hasUncaughtPageError) {
    flags.push({ flag: "warning" });
  }

  return flags;
};
