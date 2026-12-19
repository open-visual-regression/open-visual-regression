import { describe, expect, it } from "vitest";

import { resolveTargetDiffHighlight } from "../storyViewports";

describe("resolveTargetDiffHighlight", () => {
  it.each(["smart", null] as const)(
    "should use the build default (%s) when the story sets no highlight",
    (buildDefault) => {
      expect(resolveTargetDiffHighlight(buildDefault, { diff: { threshold: 0.1 } })).toBe(
        buildDefault,
      );
    },
  );

  it("should use the story's highlight over the build default", () => {
    expect(resolveTargetDiffHighlight("exact", { diff: { highlight: "smart" } })).toBe("smart");
  });

  it("should fall back to the build default for an unknown highlight", () => {
    const override = { diff: { highlight: "fuzzy" as unknown as "smart" } };
    expect(resolveTargetDiffHighlight(null, override)).toBeNull();
  });
});
