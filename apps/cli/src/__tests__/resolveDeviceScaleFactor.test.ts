import { describe, expect, it } from "vitest";

import { resolveDeviceScaleFactor } from "../config";

describe("resolveDeviceScaleFactor", () => {
  it("should default to 1 when no config exists", () => {
    expect(resolveDeviceScaleFactor(undefined)).toBe(1);
  });

  it("should default to 1 when the config omits 'deviceScaleFactor'", () => {
    expect(resolveDeviceScaleFactor({ diffThreshold: 0.1 })).toBe(1);
  });

  it.each([1, 1.5, 2, 2.25, 3])("should accept %s", (deviceScaleFactor) => {
    expect(resolveDeviceScaleFactor({ deviceScaleFactor })).toBe(deviceScaleFactor);
  });

  it.each([0, 0.5, 3.5, 1.234, Number.NaN])(
    "should throw a clear error for %s",
    (deviceScaleFactor) => {
      expect(() => resolveDeviceScaleFactor({ deviceScaleFactor })).toThrow(
        /"deviceScaleFactor" must be a number from 1 to 3/,
      );
    },
  );

  it("should throw a clear error for a string", () => {
    const config = { deviceScaleFactor: "2" as unknown as number };
    expect(() => resolveDeviceScaleFactor(config)).toThrow(/deviceScaleFactor/);
  });
});
