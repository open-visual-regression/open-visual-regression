import { describe, expect, it } from "vitest";

import { resolveTargetDiffHighlight } from "../storyViewports";

describe("resolveTargetDiffHighlight", () => {
  it("should leave the highlight unset when the story has no override", () => {
    expect(resolveTargetDiffHighlight({ reducedMotion: true })).toBeNull();
  });

  it("should use the story's override", () => {
    expect(resolveTargetDiffHighlight({ diff: { highlight: "smart" } })).toBe("smart");
  });

  it("should leave the highlight unset for an unknown value", () => {
    const override = { diff: { highlight: "fuzzy" as unknown as "smart" } };
    expect(resolveTargetDiffHighlight(override)).toBeNull();
  });
});
