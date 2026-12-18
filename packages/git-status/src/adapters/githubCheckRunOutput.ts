import type { BuildSummary, CheckSummary, SnapshotTotals } from "../checkSummary";
import type { GitStatusState, MappedStatus, PublishRequest } from "../publisher";

// GitHub rejects check run output longer than this.
export const MAX_SUMMARY_LENGTH = 65_535;

export type CheckRunOutput = {
  title: string;
  summary: string;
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

const renderRow = ({ projectName, status, totals, url }: BuildSummary): string =>
  [
    escapeCell(projectName),
    `${STATE_ICONS[status.state]} ${capitalize(status.description)}`,
    formatCount(totals?.total),
    formatCount(totals?.changed),
    formatCount(totals?.errors),
    `[View](${url})`,
  ].join(" | ");

export const renderBuildTable = (builds: BuildSummary[]): string =>
  [
    "| Project | Status | Total | Changed | Errors | |",
    "| --- | --- | ---: | ---: | ---: | --- |",
    ...builds.map((build) => `| ${renderRow(build)} |`),
  ].join("\n");

const renderSummary = ({ url, builds }: CheckSummary): string => {
  const heading = `### [View in Open Visual Regression](${url})`;
  const summary = `${heading}\n\n${renderBuildTable(builds)}`;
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

export const renderCheckRunOutput = ({
  state,
  description,
  summary,
}: PublishRequest): CheckRunOutput =>
  summary
    ? {
        title: renderTitle({ state, description }, summary.totals),
        summary: renderSummary(summary),
      }
    : { title: description, summary: description };
