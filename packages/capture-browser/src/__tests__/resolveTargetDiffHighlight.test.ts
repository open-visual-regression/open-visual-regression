import { describe, expect, it } from "vitest";

import { resolveTargetDiffHighlight } from "../storyViewports";

describe("resolveTargetDiffHighlight", () => {
  it("should leave the organization's setting when neither the build nor the story sets one", () => {
    expect(resolveTargetDiffHighlight(null, { diff: { threshold: 0.1 } })).toBeNull();
  });

  it("should use the build default when the story sets no highlight", () => {
    expect(resolveTargetDiffHighlight("smart", { diff: { threshold: 0.1 } })).toBe("smart");
  });

  it("should use the story's highlight over the build default", () => {
    expect(resolveTargetDiffHighlight("exact", { diff: { highlight: "smart" } })).toBe("smart");
  });

  it("should fall back to the build default for an unknown highlight", () => {
    const override = { diff: { highlight: "fuzzy" as unknown as "smart" } };
    expect(resolveTargetDiffHighlight("smart", override)).toBe("smart");
  });
});
