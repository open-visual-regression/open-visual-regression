import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { DiffSchema } from "@ovr/api/contracts/diffs";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";
import { describe, expect, it, render, screen } from "@/test-utils";

import { SnapshotZoomProvider } from "../../snapshot-zoom/snapshot-zoom";
import { SnapshotComparisonSection } from "../SnapshotComparisonSection";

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
  status: "unchanged",
  errorMessage: null,
  hasUncaughtPageError: false,
  isFlaky: false,
  isNew: false,
  flags: [],
  isRebuildable: false,
  isReviewable: true,
  errorLogs: [],
  queuedMs: null,
  processingMs: null,
  captureDurationMs: null,
};

const diff: DiffSchema = {
  id: "019edfc7-e040-7492-86b2-ccfdc00cf6e3",
  processingStatus: "success",
  reviewStatus: "needs_review",
  diffImagePath: "diff.png",
  baselineDiffImagePath: "diff-baseline.png",
  pixelDiffCount: 10,
  diffPercent: 1,
  baselineSnapshot: {
    imagePath: "baseline.png",
    imageWidth: 1280,
    imageHeight: 800,
    deviceScaleFactor: 1,
    commitSha: null,
    commitUrl: null,
  },
};

const renderSection = (
  diffInput: DiffSchema | null,
  baseline = diffInput?.baselineSnapshot ?? null,
  snapshotInput = snapshot,
) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SnapshotPreferencesProvider
        initialPreferences={{ sidebarOpen: false, sidebarTab: "reviews", showDiff: true }}
      >
        <SnapshotZoomProvider>
          <SnapshotComparisonSection
            snapshot={snapshotInput}
            diff={diffInput}
            baseline={baseline}
          />
        </SnapshotZoomProvider>
      </SnapshotPreferencesProvider>
    </QueryClientProvider>,
  );

describe("SnapshotComparisonSection", () => {
  it.each([
    ["there is no diff", null],
    ["the diff has no baseline", { ...diff, baselineSnapshot: null }],
  ])("should show only the new snapshot, with no baseline, when %s", (_description, diffInput) => {
    renderSection(diffInput);

    expect(screen.getByRole("img", { name: "snapshot of UI/Button Kitchen Sink" })).toBeVisible();
    expect(screen.queryByText("baseline")).not.toBeInTheDocument();
  });

  it("should show the baseline when a skipped snapshot has no diff", () => {
    renderSection(null, diff.baselineSnapshot, {
      ...snapshot,
      status: "skipped",
      imagePath: null,
      imageWidth: null,
      imageHeight: null,
    });

    expect(
      screen.getByRole("img", { name: "baseline snapshot of UI/Button Kitchen Sink" }),
    ).toBeVisible();
    expect(screen.getByText("no preview")).toBeVisible();
  });

  it("should show each snapshot with its diff overlay when there is a visible diff", () => {
    renderSection(diff);

    expect(
      screen.getByRole("img", { name: "baseline snapshot of UI/Button Kitchen Sink" }),
    ).toBeVisible();
    expect(screen.getByRole("img", { name: "snapshot of UI/Button Kitchen Sink" })).toBeVisible();
    expect(
      screen.getByRole("img", {
        name: "diff overlay of baseline snapshot of UI/Button Kitchen Sink",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("img", { name: "diff overlay of snapshot of UI/Button Kitchen Sink" }),
    ).toBeVisible();
  });

  it("should show the overlay on the new snapshot alone for a diff made before baselines had one", () => {
    renderSection({ ...diff, baselineDiffImagePath: null });

    expect(
      screen.queryByRole("img", {
        name: "diff overlay of baseline snapshot of UI/Button Kitchen Sink",
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "diff overlay of snapshot of UI/Button Kitchen Sink" }),
    ).toBeVisible();
  });

  it("should show the baseline and new snapshot without a diff overlay when there is no visible diff", () => {
    renderSection({ ...diff, diffImagePath: null, baselineDiffImagePath: null });

    expect(
      screen.getByRole("img", { name: "baseline snapshot of UI/Button Kitchen Sink" }),
    ).toBeVisible();
    expect(screen.getByRole("img", { name: "snapshot of UI/Button Kitchen Sink" })).toBeVisible();
    expect(
      screen.queryByRole("img", { name: "diff overlay of snapshot of UI/Button Kitchen Sink" }),
    ).not.toBeInTheDocument();
  });
});
