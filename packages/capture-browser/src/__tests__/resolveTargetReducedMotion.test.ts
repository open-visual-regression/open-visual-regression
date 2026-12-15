import { describe, expect, it } from "vitest";

import { resolveTargetReducedMotion } from "../storyViewports";

describe("resolveTargetReducedMotion", () => {
  it("should use the build default when the story sets no value", () => {
    expect(resolveTargetReducedMotion("no-preference", undefined)).toBe("no-preference");
    expect(resolveTargetReducedMotion("reduce", { diffThreshold: 0.1 })).toBe("reduce");
  });

  it("should use the story's value over the build default", () => {
    expect(resolveTargetReducedMotion("no-preference", { reducedMotion: "reduce" })).toBe("reduce");
    expect(resolveTargetReducedMotion("reduce", { reducedMotion: "no-preference" })).toBe(
      "no-preference",
    );
  });

  it("should fall back to the build default for an unknown value", () => {
    const override = { reducedMotion: "always" as "reduce" };
    expect(resolveTargetReducedMotion("no-preference", override)).toBe("no-preference");
    expect(
      resolveTargetReducedMotion("reduce", { reducedMotion: true as unknown as "reduce" }),
    ).toBe("reduce");
  });
});
