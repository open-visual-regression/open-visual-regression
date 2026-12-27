import type { MediaType, SnapshotFlagDetail, SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { formatKeyValueRows } from "../../table";
import { formatFlagDetail, formatFlags, getSnapshotFlags, NEW_FLAG_DETAIL } from "./flags";
import { formatStory, formatViewport } from "./table";

export type SnapshotDetailFields = {
  id: string;
  status: string;
  targetTitle: string;
  targetName: string;
  browser: string | null;
  viewportName: string | null;
  viewportWidth: number | null;
  viewportHeight: number | null;
  imagePath: string | null;
  mediaType?: MediaType;
  videoPath?: string | null;
  tracePath?: string | null;
  isFlaky: boolean;
  hasUncaughtPageError: boolean;
  isNew?: boolean;
  flags?: SnapshotFlagDetail[];
  errorMessage: string | null;
  errorLogs: { id: string; level: string; message: string; timestamp: string }[];
};

type SnapshotLog = { level: string; message: string; timestamp: string };

const formatLog = (log: SnapshotLog): string =>
  `  [${log.level}] ${log.message} (${log.timestamp})`;

export const formatSnapshotDetail = (snapshot: SnapshotDetailFields): string => {
  const rows: [string, string][] = [
    ["Snapshot", snapshot.id],
    ["Status", snapshot.status],
    [snapshot.mediaType === "video" ? "Test" : "Story", formatStory(snapshot)],
    ["Browser", snapshot.browser ?? "-"],
    ["Viewport", formatViewport(snapshot)],
    ["Image", snapshot.imagePath ?? ""],
  ];

  if (snapshot.videoPath) {
    rows.push(["Video", snapshot.videoPath]);
  }

  if (snapshot.tracePath) {
    rows.push(["Trace", snapshot.tracePath]);
  }

  const flags = getSnapshotFlags(snapshot);

  if (flags.length > 0) {
    rows.push(["Flags", formatFlags(flags)]);
  }

  if (snapshot.errorMessage) {
    rows.push(["Error", snapshot.errorMessage]);
  }

  const sections = [formatKeyValueRows(rows)];

  const flagDetails = [
    ...(snapshot.isNew ? [NEW_FLAG_DETAIL] : []),
    ...(snapshot.flags ?? []).map(formatFlagDetail),
  ];

  if (flagDetails.length > 0) {
    sections.push(`Flags:\n${flagDetails.map((detail) => `  ${detail}`).join("\n")}`);
  }

  if (snapshot.errorLogs.length > 0) {
    sections.push(`Logs:\n${snapshot.errorLogs.map(formatLog).join("\n")}`);
  }

  return sections.join("\n\n");
};

export const formatSnapshotOutput = (
  snapshot: SnapshotSchema,
  json: boolean | undefined,
): string => {
  if (json) {
    return JSON.stringify(snapshot, null, 2);
  }

  return formatSnapshotDetail(snapshot);
};
