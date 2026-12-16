import { describe, expect, it } from "vitest";

import { resolveReducedMotion } from "../config";

describe("resolveReducedMotion", () => {
  it("should default to false when no config exists", () => {
    expect(resolveReducedMotion(undefined)).toBe(false);
  });

  it("should default to false when the config omits 'reducedMotion'", () => {
    expect(resolveReducedMotion({ diffThreshold: 0.1 })).toBe(false);
  });

  it("should use the config's 'reducedMotion' when set", () => {
    expect(resolveReducedMotion({ reducedMotion: true })).toBe(true);
  });

  it("should throw a clear error for a value that isn't a boolean", () => {
    const config = { reducedMotion: "reduce" as unknown as boolean };
    expect(() => resolveReducedMotion(config)).toThrow(
      'ovr.config: "reducedMotion" must be true or false',
    );
  });
});
