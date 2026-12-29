import { describe, expect, it } from "vitest";

import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { formatSnapshotOutput } from "../detail";

const SNAPSHOT: SnapshotSchema = {
  id: "01a092d6-b0aa-71bf-9312-dd8ef48a22fb",
  buildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e0",
  project: { id: "019edfc7-e040-7492-86b2-ccfdc00cf6e1", name: "Acme Web" },
  browser: "chromium",
  viewportWidth: 1280,
  viewportHeight: 800,
  viewportName: "desktop",
  deviceScaleFactor: 1,
  targetId: "components-button--primary",
  targetName: "Primary",
  targetTitle: "Components/Button",
  fileUrl: null,
  imagePath: "project/builds/build/snapshots/snap.png",
  imageWidth: 1280,
  imageHeight: 800,
  status: "needs_review",
  hasUncaughtPageError: false,
  isFlaky: false,
  isNew: false,
  flags: [],
  errorMessage: null,
  isRebuildable: false,
  isReviewable: true,
  errorLogs: [],
  queuedMs: null,
  processingMs: null,
  captureDurationMs: null,
};

describe("formatSnapshotOutput", () => {
  it("should print the raw snapshot as JSON when json is true", () => {
    expect(formatSnapshotOutput(SNAPSHOT, true)).toBe(JSON.stringify(SNAPSHOT, null, 2));
  });

  it("should print formatted detail text, including its logs, when json is false", () => {
    const snapshot: SnapshotSchema = {
      ...SNAPSHOT,
      hasUncaughtPageError: true,
      flags: [{ flag: "warning" }],
      errorMessage: "story threw during render",
      errorLogs: [
        { id: "log-1", level: "error", message: "story threw", timestamp: "2026-09-12T10:43:15Z" },
      ],
    };

    const output = formatSnapshotOutput(snapshot, false);

    expect(output).toContain(snapshot.id);
    expect(output).toContain("Components/Button / Primary");
    expect(output).toContain("warning: the page threw an uncaught error");
    expect(output).toContain("story threw during render");
    expect(output).toContain("[error] story threw (2026-09-12T10:43:15Z)");
  });
});
