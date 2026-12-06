import { describe, expect, it } from "vitest";

import { isAbortError } from "../errors";

describe("isAbortError", () => {
  it("is true for an operation cancelled through an AbortSignal", () => {
    const controller = new AbortController();
    controller.abort();

    expect(isAbortError(controller.signal.reason)).toBe(true);
  });

  it("is false for a timeout, which is still worth logging", () => {
    expect(isAbortError(new DOMException("timed out", "TimeoutError"))).toBe(false);
  });

  it("is false for any other error", () => {
    expect(isAbortError(new Error("connect ECONNREFUSED"))).toBe(false);
    expect(isAbortError("AbortError")).toBe(false);
  });
});
