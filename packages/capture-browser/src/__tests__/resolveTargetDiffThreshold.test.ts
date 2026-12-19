import { describe, expect, it } from "vitest";

import { resolveTargetDiffThreshold } from "../storyViewports";

describe("resolveTargetDiffThreshold", () => {
  it("should use the build default when the story sets no threshold", () => {
    expect(resolveTargetDiffThreshold(0.05, { reducedMotion: true })).toBe(0.05);
  });

  it("should use the story's diff.threshold", () => {
    expect(resolveTargetDiffThreshold(0.05, { diff: { threshold: 0.2 } })).toBe(0.2);
  });

  it("should still use the deprecated diffThreshold", () => {
    expect(resolveTargetDiffThreshold(0.05, { diffThreshold: 0.2 })).toBe(0.2);
  });

  it("should prefer diff.threshold over the deprecated diffThreshold", () => {
    expect(resolveTargetDiffThreshold(0.05, { diff: { threshold: 0.3 }, diffThreshold: 0.2 })).toBe(
      0.3,
    );
  });

  it("should use a threshold of 0, so any change needs review", () => {
    expect(resolveTargetDiffThreshold(0.05, { diffThreshold: 0 })).toBe(0);
  });

  it("should fall back to the build default for a threshold above 1", () => {
    expect(resolveTargetDiffThreshold(0.05, { diff: { threshold: 1.5 } })).toBe(0.05);
  });

  it("should fall back to the build default for a threshold that isn't a number", () => {
    const override = { diff: { threshold: "0.2" as unknown as number } };
    expect(resolveTargetDiffThreshold(0.05, override)).toBe(0.05);
  });
});
