import { describe, expect, it } from "vitest";

import {
  type BuildSummaryRow,
  MAX_SUMMARY_LENGTH,
  renderBuildTable,
  renderSummary,
  renderTitle,
  toSnapshotTotals,
} from "../summary";

const counts = {
  unchanged: 5,
  auto_approved: 2,
  approved: 1,
  needs_review: 2,
  rejected: 1,
  error: 1,
  canceled: 0,
  skipped: 0,
  queued: 0,
  processing: 0,
};

const row: BuildSummaryRow = {
  projectName: "web",
  status: { state: "pending", description: "visual changes need review" },
  totals: { total: 12, changed: 4, errors: 1 },
  url: "https://ovr.example.com/projects/p/builds/b",
};

describe("toSnapshotTotals", () => {
  it("counts reviewed and unreviewed changes together", () => {
    expect(toSnapshotTotals(counts)).toEqual({ total: 12, changed: 4, errors: 1 });
  });

  it("gives the same totals before and after a vote", () => {
    const afterVote = { ...counts, needs_review: 1, approved: 2 };
    expect(toSnapshotTotals(afterVote)).toEqual(toSnapshotTotals(counts));
  });
});

describe("renderBuildTable", () => {
  it("escapes project names that would break the table", () => {
    const table = renderBuildTable([{ ...row, projectName: "a|b *c*" }]);
    expect(table).toContain("| a\\|b \\*c\\* |");
  });

  it.each([
    ["success", "✅"],
    ["failure", "❌"],
    ["error", "⚠️"],
    ["skipped", "⏭️"],
  ] as const)("marks %s builds with %s", (state, icon) => {
    const table = renderBuildTable([{ ...row, status: { state, description: "status" } }]);
    expect(table).toContain(`| ${icon} Status |`);
  });
});

describe("renderSummary", () => {
  it("falls back to the link alone when the table is too long for GitHub", () => {
    const rows = Array.from({ length: 1_000 }, () => ({ ...row, projectName: "x".repeat(100) }));
    const summary = renderSummary({ url: row.url, rows });

    expect(summary.length).toBeLessThanOrEqual(MAX_SUMMARY_LENGTH);
    expect(summary).toBe(`### [View in Open Visual Regression](${row.url})`);
  });
});

describe("renderTitle", () => {
  it("adds how many snapshots changed", () => {
    expect(renderTitle(row.status, { total: 1_200, changed: 3, errors: 0 })).toBe(
      "Visual changes need review: 3 of 1,200 snapshots changed",
    );
  });

  it("is the status alone when nothing changed", () => {
    const status = { state: "success" as const, description: "no visible changes" };
    expect(renderTitle(status, { total: 12, changed: 0, errors: 0 })).toBe("No visible changes");
  });
});
