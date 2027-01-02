import type { FlakyRetry, SnapshotFlag, SnapshotFlagDetail } from "@ovr/api/contracts/snapshots";

type SnapshotFlagFields = {
  flags?: (SnapshotFlag | SnapshotFlagDetail)[];
  isFlaky: boolean;
  hasUncaughtPageError: boolean;
  isNew?: boolean;
};

export const getSnapshotFlags = (snapshot: SnapshotFlagFields): SnapshotFlag[] => {
  // Servers that predate `flags` only send the deprecated booleans.
  if (!snapshot.flags) {
    const flags: SnapshotFlag[] = [];

    if (snapshot.isFlaky) {
      flags.push("flaky");
    }

    if (snapshot.hasUncaughtPageError) {
      flags.push("warning");
    }

    return flags;
  }

  const flags = snapshot.flags.map((flag) => (typeof flag === "string" ? flag : flag.flag));

  return snapshot.isNew ? ["new", ...flags] : flags;
};

export const formatFlags = (flags: SnapshotFlag[]): string =>
  flags.length === 0 ? "-" : flags.join(", ");

const formatTimes = (count: number): string => (count === 1 ? "1 time" : `${count} times`);

const RETRY_REASONS: Record<FlakyRetry["result"], string> = {
  flaked: "the change went away when the snapshot was retried",
  unstable: "the snapshot didn't look the same each time it was taken",
};

const formatFlakyDetail = (detail: Extract<SnapshotFlagDetail, { flag: "flaky" }>): string => {
  const reasons: string[] = [];

  if (detail.detection) {
    const { sampleCount, changeCount, revertCount, sameCommitMismatchCount } = detail.detection;

    if (changeCount > 0) {
      reasons.push(
        `screenshot changed ${formatTimes(changeCount)} across the last ${sampleCount} builds`,
      );
    }

    if (revertCount > 0) {
      reasons.push(`changed back to an earlier image ${formatTimes(revertCount)}`);
    }

    if (sameCommitMismatchCount > 0) {
      reasons.push(
        `the same code produced different screenshots ${formatTimes(sameCommitMismatchCount)}`,
      );
    }
  }

  if (detail.retry) {
    reasons.push(RETRY_REASONS[detail.retry.result]);
  }

  if (detail.matchesEarlierVariant) {
    reasons.push("matches an earlier image of this snapshot");
  }

  return `flaky: ${reasons.join("; ")}`;
};

export const NEW_FLAG_DETAIL = "new: there was no baseline to compare against";

export const formatFlagDetail = (detail: SnapshotFlagDetail): string => {
  switch (detail.flag) {
    case "flaky":
      return formatFlakyDetail(detail);
    case "warning":
      return "warning: the page threw an uncaught error";
    default: {
      const unrecognized: never = detail;
      return (unrecognized as { flag: string }).flag;
    }
  }
};
