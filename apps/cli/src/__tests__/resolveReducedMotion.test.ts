import { describe, expect, it } from "vitest";

import { resolveReducedMotion } from "../config";

describe("resolveReducedMotion", () => {
  it("should default to 'no-preference' when no config exists", () => {
    expect(resolveReducedMotion(undefined)).toBe("no-preference");
  });

  it("should default to 'no-preference' when the config omits 'reducedMotion'", () => {
    expect(resolveReducedMotion({ diffThreshold: 0.1 })).toBe("no-preference");
  });

  it("should use the config's 'reducedMotion' when set", () => {
    expect(resolveReducedMotion({ reducedMotion: "reduce" })).toBe("reduce");
    expect(resolveReducedMotion({ reducedMotion: "no-preference" })).toBe("no-preference");
  });

  it("should throw a clear error for an unknown value", () => {
    const config = { reducedMotion: "always" as "reduce" };
    expect(() => resolveReducedMotion(config)).toThrow(
      'ovr.config: "reducedMotion" must be "reduce" or "no-preference"',
    );
    expect(() => resolveReducedMotion({ reducedMotion: true as unknown as "reduce" })).toThrow(
      /reducedMotion/,
    );
  });
});
