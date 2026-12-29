import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";
import { describe, expect, it, render, screen } from "@/test-utils";

import { SnapshotZoomProvider } from "../../snapshot-zoom/snapshot-zoom";
import { SnapshotImageSection } from "../SnapshotImageSection";

const snapshot: SnapshotSchema = {
  id: "019edfc7-e040-7492-86b2-ccfdc00cf6e2",
  buildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e0",
  project: { id: "019edfc7-e040-7492-86b2-ccfdc00cf6e1", name: "Acme Web" },
  browser: "chromium",
  viewportWidth: 1280,
  viewportHeight: 800,
  viewportName: "desktop",
  deviceScaleFactor: 1,
  targetId: "ui-button--primary",
  targetName: "Kitchen Sink",
  targetTitle: "UI/Button",
  fileUrl: null,
  imagePath: "new.png",
  imageWidth: 1280,
  imageHeight: 800,
  status: "auto_approved",
  errorMessage: null,
  hasUncaughtPageError: false,
  isFlaky: false,
  isNew: false,
  flags: [],
  isRebuildable: false,
  isReviewable: false,
  errorLogs: [],
  queuedMs: null,
  processingMs: null,
  captureDurationMs: null,
};

const renderSection = (overrides: Partial<SnapshotSchema> = {}) =>
  render(
    <SnapshotPreferencesProvider>
      <SnapshotZoomProvider>
        <SnapshotImageSection snapshot={{ ...snapshot, ...overrides }} />
      </SnapshotZoomProvider>
    </SnapshotPreferencesProvider>,
  );

describe("SnapshotImageSection", () => {
  it("should zoom in on the snapshot when clicked", async ({ user }) => {
    renderSection();

    await user.click(screen.getByRole("button", { name: "zoom snapshot" }));

    expect(screen.getByRole("dialog", { name: "UI/Button Kitchen Sink" })).toBeVisible();
  });

  it.each([
    ["being retaken", "queued"],
    ["being retaken", "processing"],
    ["canceled", "canceled"],
    ["skipped", "skipped"],
    ["no preview", "error"],
  ] as const)("should say %s when a snapshot with no image is %s", (message, status) => {
    renderSection({ status, imagePath: null, imageWidth: null, imageHeight: null });

    expect(screen.getByText(message)).toBeVisible();
    expect(screen.getByRole("button", { name: "zoom snapshot" })).toBeDisabled();
  });
});
