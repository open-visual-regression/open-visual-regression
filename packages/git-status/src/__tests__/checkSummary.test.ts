import { describe, expect, it } from "vitest";

import { toSnapshotTotals } from "../checkSummary";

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

describe("toSnapshotTotals", () => {
  it("counts reviewed and unreviewed changes together", () => {
    expect(toSnapshotTotals(counts)).toEqual({ total: 12, changed: 4, errors: 1 });
  });

  it("gives the same totals before and after a vote", () => {
    const afterVote = { ...counts, needs_review: 1, approved: 2 };
    expect(toSnapshotTotals(afterVote)).toEqual(toSnapshotTotals(counts));
  });
});
