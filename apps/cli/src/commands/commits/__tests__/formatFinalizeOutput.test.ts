import { describe, expect, it } from "vitest";

import { formatFinalizeOutput } from "../finalize";

const COMMIT_SHA = "4f2c9e1a7b3d5f6e8c0a2b4d6f8e0c2a4b6d8f0e";

describe("formatFinalizeOutput", () => {
  it("should print the commit and its counts as JSON when json is true", () => {
    expect(
      JSON.parse(formatFinalizeOutput(COMMIT_SHA, { buildCount: 3, repositoryCount: 2 }, true)),
    ).toEqual({ commitSha: COMMIT_SHA, buildCount: 3, repositoryCount: 2 });
  });

  it("should say how many builds the commit's status check covers", () => {
    expect(formatFinalizeOutput(COMMIT_SHA, { buildCount: 3, repositoryCount: 1 }, false)).toBe(
      "Finalized 4f2c9e1. Its status check covers 3 builds and can pass once they do.",
    );
  });

  it("should say build, not builds, for one build", () => {
    expect(
      formatFinalizeOutput(COMMIT_SHA, { buildCount: 1, repositoryCount: 1 }, false),
    ).toContain("covers 1 build and");
  });

  it("should explain when none of the commit's builds report to a combined status check", () => {
    expect(formatFinalizeOutput(COMMIT_SHA, { buildCount: 0, repositoryCount: 0 }, false)).toBe(
      "Finalized 4f2c9e1. None of its builds report to a combined status check, so there's nothing to update.",
    );
  });

  it("should explain when the status has no repository to be posted to", () => {
    expect(formatFinalizeOutput(COMMIT_SHA, { buildCount: 2, repositoryCount: 0 }, false)).toBe(
      "Finalized 4f2c9e1. Its status check covers 2 builds, but none of their projects has a git integration, so it isn't posted anywhere.",
    );
  });
});
