import { describe, expect, it } from "vitest";

import { formatFinalizeOutput } from "../finalize";

const COMMIT_SHA = "4f2c9e1a7b3d5f6e8c0a2b4d6f8e0c2a4b6d8f0e";

describe("formatFinalizeOutput", () => {
  it("should print the commit and its build count as JSON when json is true", () => {
    expect(JSON.parse(formatFinalizeOutput(COMMIT_SHA, 3, true))).toEqual({
      commitSha: COMMIT_SHA,
      buildCount: 3,
    });
  });

  it("should say how many builds the commit's status check covers", () => {
    expect(formatFinalizeOutput(COMMIT_SHA, 3, false)).toBe(
      "Finalized 4f2c9e1. Its status check covers 3 builds and can pass once they do.",
    );
  });

  it("should say build, not builds, for one build", () => {
    expect(formatFinalizeOutput(COMMIT_SHA, 1, false)).toContain("covers 1 build and");
  });

  it("should explain when the commit has no builds to cover", () => {
    expect(formatFinalizeOutput(COMMIT_SHA, 0, false)).toBe(
      "Finalized 4f2c9e1, but none of its builds are from a project connected to a repository, so there's no status check to update.",
    );
  });
});
