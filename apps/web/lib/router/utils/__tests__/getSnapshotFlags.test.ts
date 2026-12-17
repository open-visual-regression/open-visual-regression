import { describe, expect, it } from "@/test-utils";

import { getSnapshotFlags } from "../snapshotFlags";

describe("getSnapshotFlags", () => {
  it.each([
    [false, false, false, []],
    [true, false, false, ["flaky"]],
    [false, true, false, ["warning"]],
    [true, true, false, ["flaky", "warning"]],
    [false, false, true, ["new"]],
    [true, true, true, ["new", "flaky", "warning"]],
  ])(
    "should flag isFlaky=%s hasUncaughtPageError=%s isNew=%s as %j",
    (isFlaky, hasUncaughtPageError, isNew, expected) => {
      expect(getSnapshotFlags({ isFlaky, hasUncaughtPageError, isNew })).toEqual(expected);
    },
  );
});
