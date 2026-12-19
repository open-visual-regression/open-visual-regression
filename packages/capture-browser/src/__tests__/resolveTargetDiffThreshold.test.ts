import { describe, expect, it } from "vitest";

import { resolveTargetDiffThreshold } from "../storyViewports";

describe("resolveTargetDiffThreshold", () => {
  it("should use the build default when the story has no override", () => {
    expect(resolveTargetDiffThreshold(0.05, undefined)).toBe(0.05);
    expect(resolveTargetDiffThreshold(0.05, { reducedMotion: true })).toBe(0.05);
  });

  it("should use the story's override, including 0 to review any change", () => {
    expect(resolveTargetDiffThreshold(0.05, { diff: { threshold: 0.2 } })).toBe(0.2);
    expect(resolveTargetDiffThreshold(0.05, { diffThreshold: 0 })).toBe(0);
  });

  it("should fall back to the build default for an out-of-range override", () => {
    expect(resolveTargetDiffThreshold(0.05, { diff: { threshold: 1.5 } })).toBe(0.05);
  });

  it("should fall back to the build default when the override isn't a number", () => {
    const override = { diff: { threshold: "0.2" as unknown as number } };
    expect(resolveTargetDiffThreshold(0.05, override)).toBe(0.05);
  });
});
