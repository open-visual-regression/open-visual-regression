import { describe, expect, it } from "vitest";

import { resolveUploadCode } from "../config";

describe("resolveUploadCode", () => {
  it("should default to true when no config exists", () => {
    expect(resolveUploadCode(undefined)).toBe(true);
  });

  it("should default to true when the config omits 'uploadCode'", () => {
    expect(resolveUploadCode({ diffThreshold: 0.1 })).toBe(true);
  });

  it("should use the config's 'uploadCode' when set", () => {
    expect(resolveUploadCode({ uploadCode: false })).toBe(false);
  });

  it("should throw a clear error for a value that isn't a boolean", () => {
    const config = { uploadCode: "yes" as never };
    expect(() => resolveUploadCode(config)).toThrow(
      'ovr.config: "uploadCode" must be true or false',
    );
  });
});
