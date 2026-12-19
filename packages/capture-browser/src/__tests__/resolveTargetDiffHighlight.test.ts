import { describe, expect, it } from "vitest";

import { resolveTargetDiffHighlight } from "../storyViewports";

describe("resolveTargetDiffHighlight", () => {
  it("should leave the project's setting when the story sets no highlight", () => {
    expect(resolveTargetDiffHighlight({ diff: { threshold: 0.1 } })).toBeNull();
  });

  it("should use the story's highlight", () => {
    expect(resolveTargetDiffHighlight({ diff: { highlight: "smart" } })).toBe("smart");
  });

  it("should leave the project's setting for an unknown highlight", () => {
    const override = { diff: { highlight: "fuzzy" as unknown as "smart" } };
    expect(resolveTargetDiffHighlight(override)).toBeNull();
  });
});
