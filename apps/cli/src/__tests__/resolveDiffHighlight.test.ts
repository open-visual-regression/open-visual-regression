import { describe, expect, it } from "vitest";

import { resolveDiffHighlight } from "../config";

describe("resolveDiffHighlight", () => {
  it("should leave the highlight unset when no config exists", () => {
    expect(resolveDiffHighlight(undefined)).toBeUndefined();
  });

  it("should leave the highlight unset when the config omits 'diff.highlight'", () => {
    expect(resolveDiffHighlight({ diff: { threshold: 0.1 } })).toBeUndefined();
  });

  it("should use the config's 'diff.highlight' when set", () => {
    expect(resolveDiffHighlight({ diff: { highlight: "smart" } })).toBe("smart");
  });

  it("should throw a clear error for an unknown value", () => {
    const config = { diff: { highlight: "fuzzy" as unknown as "exact" } };
    expect(() => resolveDiffHighlight(config)).toThrow(
      'ovr.config: "diff.highlight" must be "exact" or "smart"',
    );
  });
});
