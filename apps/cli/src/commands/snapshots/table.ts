import type { BuildSnapshotSchema } from "@ovr/api/contracts/snapshots";

import {
  formatAppliedFilters,
  formatNextPageHint,
  formatTable,
  type AppliedFilters,
} from "../../table";
import { formatFlags, getSnapshotFlags } from "./flags";

export type SnapshotsTableRow = {
  id: string;
  status: string;
  story: string;
  browser: string;
  viewport: string;
  diffPercent: string;
  flags: string;
};

const HEADERS = ["SNAPSHOT", "STATUS", "STORY", "BROWSER", "VIEWPORT", "DIFF%", "FLAGS"];

const DIFF_PERCENT_PRECISION = 2;

type StoryTarget = { targetTitle: string; targetName: string };

export const formatStory = (snapshot: StoryTarget): string =>
  `${snapshot.targetTitle} / ${snapshot.targetName}`;

type ViewportTarget = {
  viewportName: string;
  viewportWidth: number;
  viewportHeight: number | null;
};

export const formatViewport = (snapshot: ViewportTarget): string =>
  `${snapshot.viewportName} ${snapshot.viewportWidth}x${snapshot.viewportHeight ?? "full"}`;

export const formatDiffPercent = (diffPercent: number | null): string =>
  diffPercent === null ? "-" : diffPercent.toFixed(DIFF_PERCENT_PRECISION);

export const formatSnapshotsTable = (rows: SnapshotsTableRow[]): string =>
  formatTable(
    HEADERS,
    rows.map((row) => [
      row.id,
      row.status,
      row.story,
      row.browser,
      row.viewport,
      row.diffPercent,
      row.flags,
    ]),
  );

export type SnapshotsOutput = {
  snapshots: BuildSnapshotSchema[];
  total: number;
  nextCursor: string | null;
  filters?: AppliedFilters;
};

const FLAKY_DETECTION_HINT =
  "OVR only looks for flaky snapshots when flaky detection is on, and it's off by default. An admin can check it under Settings → Jobs.";

export const formatSnapshotsOutput = (
  { snapshots, total, nextCursor, filters }: SnapshotsOutput,
  json: boolean | undefined,
): string => {
  if (json) {
    return JSON.stringify({ snapshots, total, nextCursor }, null, 2);
  }

  if (snapshots.length === 0) {
    return [
      "No snapshots found.",
      formatAppliedFilters(filters),
      filters?.flag?.includes("flaky") && FLAKY_DETECTION_HINT,
    ]
      .filter(Boolean)
      .join("\n");
  }

  const table = formatSnapshotsTable(
    snapshots.map((snapshot) => ({
      id: snapshot.id,
      status: snapshot.status,
      story: formatStory(snapshot),
      browser: snapshot.browser,
      viewport: formatViewport(snapshot),
      diffPercent: formatDiffPercent(snapshot.diffPercent),
      flags: formatFlags(getSnapshotFlags(snapshot)),
    })),
  );

  if (!nextCursor) {
    return table;
  }

  return `${table}\n\n${formatNextPageHint(snapshots.length, total, nextCursor)}`;
};
