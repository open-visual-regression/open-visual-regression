import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_DIFF_THRESHOLD, resolveDiffThreshold } from "../config";

describe("resolveDiffThreshold", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should use the default when no config exists", () => {
    expect(resolveDiffThreshold(undefined)).toBe(DEFAULT_DIFF_THRESHOLD);
  });

  it("should use the config's 'diff.threshold' without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(resolveDiffThreshold({ diff: { threshold: 0.2 } })).toBe(0.2);
    expect(warn).not.toHaveBeenCalled();
  });

  it("should still use the deprecated 'diffThreshold', with a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(resolveDiffThreshold({ diffThreshold: 0.2 })).toBe(0.2);
    expect(warn).toHaveBeenCalledWith(
      'ovr.config: "diffThreshold" is deprecated. Use "diff.threshold" instead.',
    );
  });

  it("should throw when both 'diff.threshold' and 'diffThreshold' are set", () => {
    expect(() => resolveDiffThreshold({ diff: { threshold: 0.2 }, diffThreshold: 0.1 })).toThrow(
      'ovr.config: set "diff.threshold" only. "diffThreshold" is deprecated',
    );
  });

  it.each([0, 1.5, "0.2" as unknown as number])(
    "should name 'diff.threshold' in the error for %s",
    (threshold) => {
      expect(() => resolveDiffThreshold({ diff: { threshold } })).toThrow(
        'ovr.config: "diff.threshold" must be greater than 0 and at most 1',
      );
    },
  );
});
