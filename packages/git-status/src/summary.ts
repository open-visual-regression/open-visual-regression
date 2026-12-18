import type { SnapshotDisplayStatusCounts } from "@ovr/db/repository/snapshots";

import type { GitStatusState, MappedStatus } from "./publisher";

// GitHub rejects check run output longer than this.
export const MAX_SUMMARY_LENGTH = 65_535;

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

export type BuildSummaryRow = {
  projectName: string;
  status: MappedStatus;
  // Null while the build is still being captured, when the totals would be partial.
  totals: SnapshotTotals | null;
  url: string;
};

const STATE_ICONS: Record<GitStatusState, string> = {
  pending: "⏳",
  success: "✅",
  failure: "❌",
  error: "⚠️",
  skipped: "⏭️",
};

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// Keeps a value from breaking out of its table cell or being read as Markdown.
const escapeCell = (text: string): string =>
  text.replace(/[\\`*_[\]<>|]/g, (char) => `\\${char}`).replace(/\s+/g, " ");

const formatCount = (count: number | undefined): string =>
  count === undefined ? "–" : count.toLocaleString("en-US");

const renderRow = ({ projectName, status, totals, url }: BuildSummaryRow): string =>
  [
    escapeCell(projectName),
    `${STATE_ICONS[status.state]} ${capitalize(status.description)}`,
    formatCount(totals?.total),
    formatCount(totals?.changed),
    formatCount(totals?.errors),
    `[View](${url})`,
  ].join(" | ");

export const renderBuildTable = (rows: BuildSummaryRow[]): string =>
  [
    "| Project | Status | Total | Changed | Errors | |",
    "| --- | --- | ---: | ---: | ---: | --- |",
    ...rows.map((row) => `| ${renderRow(row)} |`),
  ].join("\n");

type SummaryInput = {
  url: string;
  rows: BuildSummaryRow[];
};

export const renderSummary = ({ url, rows }: SummaryInput): string => {
  const heading = `### [View in Open Visual Regression](${url})`;
  const summary = `${heading}\n\n${renderBuildTable(rows)}`;
  return summary.length <= MAX_SUMMARY_LENGTH ? summary : heading;
};

export const renderTitle = (status: MappedStatus, totals: SnapshotTotals | null): string => {
  const description = capitalize(status.description);
  if (!totals || totals.changed === 0) {
    return description;
  }
  const changed = `${totals.changed.toLocaleString("en-US")} of ${totals.total.toLocaleString("en-US")} snapshots changed`;
  return `${description}: ${changed}`;
};
