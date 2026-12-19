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

  it.each([0, -0.1, 1.5, "0.2"])("should fall back to the build default for %s", (threshold) => {
    const override = { diff: { threshold: threshold as number } };
    expect(resolveTargetDiffThreshold(0.05, override)).toBe(0.05);
  });
});
