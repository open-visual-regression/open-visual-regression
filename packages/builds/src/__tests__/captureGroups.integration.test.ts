import { toCaptureGroups } from "../lib/captureGroups";
import { describe, expect, test } from "./fixtures";

type Snapshot = Parameters<typeof toCaptureGroups>[0][number];

const snapshot = (id: string, targetId: string, viewportWidth: number): Snapshot => ({
  id,
  targetId,
  browser: "chromium",
  viewportWidth,
  viewportHeight: 0,
  externalRequestAllowlist: null,
});

describe("toCaptureGroups", () => {
  test("should put a target's viewports next to each other, narrowest first", () => {
    const groups = toCaptureGroups([
      snapshot("b-1280", "target-b", 1280),
      snapshot("a-1280", "target-a", 1280),
      snapshot("b-375", "target-b", 375),
      snapshot("a-375", "target-a", 375),
    ]);

    expect(groups).toEqual([
      {
        browser: "chromium",
        externalRequestAllowlist: null,
        snapshotIds: ["a-375", "a-1280", "b-375", "b-1280"],
      },
    ]);
  });

  test("should start a new group rather than split a target across two", () => {
    const targets = ["target-a", "target-b", "target-c", "target-d"];
    const snapshots = targets.flatMap((targetId) =>
      [375, 768, 1280].map((width) => snapshot(`${targetId}-${width}`, targetId, width)),
    );

    const groups = toCaptureGroups(snapshots);

    expect(groups.map((group) => group.snapshotIds)).toEqual([
      [
        "target-a-375",
        "target-a-768",
        "target-a-1280",
        "target-b-375",
        "target-b-768",
        "target-b-1280",
        "target-c-375",
        "target-c-768",
        "target-c-1280",
      ],
      ["target-d-375", "target-d-768", "target-d-1280"],
    ]);
  });

  test("should give a target with more snapshots than a group holds a group of its own", () => {
    const widths = Array.from({ length: 12 }, (_, index) => 300 + index * 100);
    const groups = toCaptureGroups([
      snapshot("before", "target-a", 375),
      ...widths.map((width) => snapshot(`wide-${width}`, "target-b", width)),
      snapshot("after", "target-c", 375),
    ]);

    expect(groups.map((group) => group.snapshotIds.length)).toEqual([1, 12, 1]);
  });
});
