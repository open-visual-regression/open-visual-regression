import { describe, expect, it } from "vitest";

import { resolveTargetDiffHighlight } from "../storyViewports";

describe("resolveTargetDiffHighlight", () => {
  it("should use the build default when the story has no override", () => {
    expect(resolveTargetDiffHighlight(null, undefined)).toBeNull();
    expect(resolveTargetDiffHighlight("smart", { reducedMotion: true })).toBe("smart");
  });

  it("should use the story's override", () => {
    expect(resolveTargetDiffHighlight("exact", { diff: { highlight: "smart" } })).toBe("smart");
  });

  it("should fall back to the build default for an unknown value", () => {
    const override = { diff: { highlight: "fuzzy" as unknown as "smart" } };
    expect(resolveTargetDiffHighlight("smart", override)).toBe("smart");
  });
});
