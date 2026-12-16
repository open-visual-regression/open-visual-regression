import { describe, expect, it } from "vitest";

import { resolveTargetReducedMotion } from "../storyViewports";

describe("resolveTargetReducedMotion", () => {
  it("should use the build default when the story sets no value", () => {
    expect(resolveTargetReducedMotion(true, { diffThreshold: 0.1 })).toBe(true);
  });

  it("should use the story's value over the build default", () => {
    expect(resolveTargetReducedMotion(true, { reducedMotion: false })).toBe(false);
  });

  it("should fall back to the build default for a value that isn't a boolean", () => {
    const override = { reducedMotion: "reduce" as unknown as boolean };
    expect(resolveTargetReducedMotion(true, override)).toBe(true);
  });
});
