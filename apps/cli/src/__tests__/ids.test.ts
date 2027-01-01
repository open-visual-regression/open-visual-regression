import { describe, expect, it } from "vitest";

import { parseBuildId, parseSnapshotId } from "../ids";

const BUILD_ID = "01a092d6-b0aa-71bf-9312-dd8ef48a22fb";
const SNAPSHOT_ID = "01a092d6-c4d8-7557-a9e7-06af8e56bed4";
const BUILD_URL = `https://ovr.example.com/projects/019fa33f-5b13-72aa-9542-3c32b4dd4038/builds/${BUILD_ID}`;

describe("ids", () => {
  it("should accept a build ID", () => {
    expect(parseBuildId(BUILD_ID)).toBe(BUILD_ID);
  });

  it("should find the build ID in a build's URL", () => {
    expect(parseBuildId(`${BUILD_URL}?status=needs_review`)).toBe(BUILD_ID);
  });

  it("should find each ID in the URL of a build's snapshot", () => {
    const url = `${BUILD_URL}/snapshots/${SNAPSHOT_ID}`;

    expect(parseBuildId(url)).toBe(BUILD_ID);
    expect(parseSnapshotId(url)).toBe(SNAPSHOT_ID);
  });

  it("should say what to pass when the value has no build ID", () => {
    expect(() => parseBuildId("https://ovr.example.com/builds")).toThrow(
      "Pass a build ID, or the build's URL in OVR.",
    );
  });

  it("should say what to pass when the value has no snapshot ID", () => {
    expect(() => parseSnapshotId(BUILD_URL)).toThrow(
      "Pass a snapshot ID, or the snapshot's URL in OVR.",
    );
  });
});
