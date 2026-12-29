import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { vi } from "vitest";

import type { DiffSchema } from "@ovr/api/contracts/diffs";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";
import { Toaster } from "@ovr/ui/components/sonner";

import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";
import { serverClient } from "@/lib/router";
import { createORPCError } from "@/lib/testing/orpc";
import { type SnapshotFilters } from "@/lib/utils/snapshotFilters";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { SnapshotZoomProvider } from "../../snapshot-zoom/snapshot-zoom";
import { SnapshotActionsRow } from "../SnapshotActionsRow";

vi.mock("@/lib/router");
vi.mock("next/navigation");

const mockRebuild = vi.mocked(serverClient.snapshots.rebuild);
const mockCastVote = vi.mocked(serverClient.diffs.castVote);
const mockRefresh = vi.mocked(useRouter)().refresh;
const mockPush = vi.mocked(useRouter)().push;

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
  status: "needs_review",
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

const projectId = "019edfc7-e040-7492-86b2-ccfdc00cf6e1";
const buildId = "019edfc7-e040-7492-86b2-ccfdc00cf6e0";
const prevSnapshotId = "019edfc7-e040-7492-86b2-ccfdc00cf6e4";
const nextSnapshotId = "019edfc7-e040-7492-86b2-ccfdc00cf6e5";
const latestBuildId = "019edfc7-e040-7492-86b2-ccfdc00cf6e6";

const renderComponent = (
  props: Partial<{
    snapshot: SnapshotSchema;
    diff: DiffSchema | null;
    latestBuildId: string | null;
    prevSnapshotId: string | null;
    nextSnapshotId: string | null;
    position: number | null;
    total: number | null;
    filters: SnapshotFilters;
    canReview: boolean;
    hasVoted: boolean;
    sidebarCollapsed: boolean;
    onToggleSidebar: () => void;
  }> = {},
) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SnapshotPreferencesProvider
        initialPreferences={{ sidebarOpen: false, sidebarTab: "reviews", showDiff: true }}
      >
        <SnapshotZoomProvider>
          <SnapshotActionsRow
            snapshot={snapshot}
            diff={diff}
            backPath={`/projects/${projectId}/builds/${buildId}`}
            snapshotsPath={`/projects/${projectId}/builds/${buildId}/snapshots`}
            latestBuildId={null}
            prevSnapshotId={prevSnapshotId}
            nextSnapshotId={nextSnapshotId}
            position={3}
            total={5}
            canReview={true}
            hasVoted={false}
            sidebarCollapsed={true}
            onToggleSidebar={vi.fn()}
            {...props}
          />
        </SnapshotZoomProvider>
      </SnapshotPreferencesProvider>
      <Toaster />
    </QueryClientProvider>,
  );

describe("SnapshotActionsRow", () => {
  const nextSnapshotHref = `/projects/${projectId}/builds/${buildId}/snapshots/${nextSnapshotId}`;

  it("should approve the diff and navigate to the next snapshot immediately, without waiting for the request", async ({
    user,
  }) => {
    mockCastVote.mockResolvedValue([null, undefined]);
    renderComponent();

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    await waitFor(() =>
      expect(mockCastVote).toHaveBeenCalledWith({ diffId: diff.id, vote: "approve" }),
    );
    expect(mockPush).toHaveBeenCalledWith(nextSnapshotHref);
  });

  it("should reject the diff and navigate to the next snapshot immediately, without waiting for the request", async ({
    user,
  }) => {
    mockCastVote.mockResolvedValue([null, undefined]);
    renderComponent();

    await user.click(screen.getByRole("button", { name: /^reject$/i }));

    await waitFor(() =>
      expect(mockCastVote).toHaveBeenCalledWith({ diffId: diff.id, vote: "reject" }),
    );
    expect(mockPush).toHaveBeenCalledWith(nextSnapshotHref);
  });

  it("should navigate to the next snapshot while the vote is still in flight", async ({ user }) => {
    const castVote = Promise.withResolvers<[null, undefined]>();
    mockCastVote.mockReturnValue(castVote.promise);
    renderComponent();

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    expect(mockPush).toHaveBeenCalledWith(nextSnapshotHref);
    expect(mockRefresh).not.toHaveBeenCalled();

    castVote.resolve([null, undefined]);
  });

  it("should refresh the build page behind it after approving and moving on", async ({ user }) => {
    mockCastVote.mockResolvedValue([null, undefined]);
    renderComponent();

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    expect(mockPush).toHaveBeenCalledWith(nextSnapshotHref);
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("should refresh without navigating when approving the last snapshot in the queue", async ({
    user,
  }) => {
    mockCastVote.mockResolvedValue([null, undefined]);
    renderComponent({ nextSnapshotId: null });

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    expect(mockPush).not.toHaveBeenCalled();
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("should refresh without navigating when rejecting the last snapshot in the queue", async ({
    user,
  }) => {
    mockCastVote.mockResolvedValue([null, undefined]);
    renderComponent({ nextSnapshotId: null });

    await user.click(screen.getByRole("button", { name: /^reject$/i }));

    expect(mockPush).not.toHaveBeenCalled();
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("should stay on the snapshot when changing an existing vote to approve", async ({ user }) => {
    mockCastVote.mockResolvedValue([null, undefined]);
    renderComponent({ snapshot: { ...snapshot, status: "rejected" }, hasVoted: true });

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    await waitFor(() =>
      expect(mockCastVote).toHaveBeenCalledWith({ diffId: diff.id, vote: "approve" }),
    );
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("should stay on the snapshot when changing an existing vote to reject", async ({ user }) => {
    mockCastVote.mockResolvedValue([null, undefined]);
    renderComponent({ snapshot: { ...snapshot, status: "approved" }, hasVoted: true });

    await user.click(screen.getByRole("button", { name: /^reject$/i }));

    await waitFor(() =>
      expect(mockCastVote).toHaveBeenCalledWith({ diffId: diff.id, vote: "reject" }),
    );
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("should show a changed vote straight away, while the request is still in flight", async ({
    user,
  }) => {
    const castVote = Promise.withResolvers<[null, undefined]>();
    mockCastVote.mockReturnValue(castVote.promise);
    renderComponent({ snapshot: { ...snapshot, status: "rejected" }, hasVoted: true });

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    expect(screen.getByRole("button", { name: /^approved$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^reject$/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^rejected$/i })).not.toBeInTheDocument();

    castVote.resolve([null, undefined]);
  });

  it("should put the previous vote back if changing it fails", async ({ user }) => {
    mockCastVote.mockResolvedValue([createORPCError("CONFLICT", 409), undefined]);
    renderComponent({ snapshot: { ...snapshot, status: "rejected" }, hasVoted: true });

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    expect(await screen.findByText("CONFLICT")).toBeVisible();
    // The vote is put back before the request stops pending, so approve is enabled last.
    await waitFor(() => expect(screen.getByRole("button", { name: /^approve$/i })).toBeEnabled());
    expect(screen.getByRole("button", { name: /^rejected$/i })).toBeDisabled();
  });

  it("should still navigate to the next snapshot optimistically, then show an error toast if approving fails", async ({
    user,
  }) => {
    mockCastVote.mockResolvedValue([createORPCError("CONFLICT", 409), undefined]);
    renderComponent();

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    expect(mockPush).toHaveBeenCalledWith(nextSnapshotHref);
    expect(await screen.findByText("CONFLICT")).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("should still navigate to the next snapshot optimistically, then show an error toast if rejecting fails", async ({
    user,
  }) => {
    mockCastVote.mockResolvedValue([createORPCError("CONFLICT", 409), undefined]);
    renderComponent();

    await user.click(screen.getByRole("button", { name: /^reject$/i }));

    expect(mockPush).toHaveBeenCalledWith(nextSnapshotHref);
    expect(await screen.findByText("CONFLICT")).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("should show approve as disabled and labeled when already approved", () => {
    renderComponent({ snapshot: { ...snapshot, status: "approved" } });

    expect(screen.getByRole("button", { name: /^approved$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^reject$/i })).toBeEnabled();
  });

  it("should show reject as disabled and labeled when already rejected", () => {
    renderComponent({ snapshot: { ...snapshot, status: "rejected" } });

    expect(screen.getByRole("button", { name: /^rejected$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^approve$/i })).toBeEnabled();
  });

  it("should hide approve and reject when there is no diff", () => {
    renderComponent({ diff: null });

    expect(screen.queryByRole("button", { name: /^approve$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^reject$/i })).not.toBeInTheDocument();
  });

  it("should hide approve and reject when the snapshot is not reviewable", () => {
    renderComponent({ snapshot: { ...snapshot, isReviewable: false } });

    expect(screen.queryByRole("button", { name: /^approve$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^reject$/i })).not.toBeInTheDocument();
  });

  it("should hide approve and reject for a viewer", () => {
    renderComponent({ canReview: false });

    expect(screen.queryByRole("button", { name: /^approve$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^reject$/i })).not.toBeInTheDocument();
  });

  it("should link to the latest build when this snapshot's build is outdated", () => {
    renderComponent({
      latestBuildId,
      snapshot: { ...snapshot, isReviewable: false, isRebuildable: false },
    });

    expect(screen.getByRole("link", { name: /view latest build/i })).toHaveAttribute(
      "href",
      `/projects/${projectId}/builds/${latestBuildId}`,
    );
    expect(screen.queryByRole("button", { name: /^approve$/i })).not.toBeInTheDocument();
  });

  it("should not link to the latest build when this is the latest build", () => {
    renderComponent();

    expect(screen.queryByRole("link", { name: /view latest build/i })).not.toBeInTheDocument();
  });

  it("should link to the previous snapshot", () => {
    renderComponent();

    expect(screen.getByRole("link", { name: /prev/i })).toHaveAttribute(
      "href",
      `/projects/${projectId}/builds/${buildId}/snapshots/${prevSnapshotId}`,
    );
  });

  it("should link to the next snapshot", () => {
    renderComponent();

    expect(screen.getByRole("link", { name: /next/i })).toHaveAttribute(
      "href",
      `/projects/${projectId}/builds/${buildId}/snapshots/${nextSnapshotId}`,
    );
  });

  it("should link back to the build", () => {
    renderComponent();

    expect(screen.getByRole("link", { name: /back/i })).toHaveAttribute(
      "href",
      `/projects/${projectId}/builds/${buildId}`,
    );
  });

  it.each([
    [/prev/i, `/projects/${projectId}/builds/${buildId}/snapshots/${prevSnapshotId}`],
    [/next/i, `/projects/${projectId}/builds/${buildId}/snapshots/${nextSnapshotId}`],
    [/back/i, `/projects/${projectId}/builds/${buildId}`],
  ])("should keep the build's filters on the %s link", (name, href) => {
    renderComponent({
      filters: { statuses: ["needs_review"], browsers: ["chromium"], viewports: [], flags: [] },
    });

    expect(screen.getByRole("link", { name })).toHaveAttribute(
      "href",
      `${href}?status=needs_review&browser=chromium`,
    );
  });

  it("should keep the build's filters when moving on after a review", async ({ user }) => {
    mockCastVote.mockResolvedValue([null, undefined]);
    renderComponent({
      filters: { statuses: ["needs_review"], browsers: [], viewports: [], flags: [] },
    });

    await user.click(screen.getByRole("button", { name: /^approve$/i }));

    expect(mockPush).toHaveBeenCalledWith(`${nextSnapshotHref}?status=needs_review`);
  });

  it("should disable prev when there is no previous snapshot", () => {
    renderComponent({ prevSnapshotId: null });

    expect(screen.getByRole("button", { name: /prev/i })).toBeDisabled();
  });

  it("should disable next when there is no next snapshot", () => {
    renderComponent({ nextSnapshotId: null });

    expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
  });

  it("should show the position within the review queue", () => {
    renderComponent({ position: 3, total: 5 });

    expect(screen.getByText("3/5")).toBeVisible();
  });

  it("should hide the position when the snapshot isn't in the review queue", () => {
    renderComponent({ position: null, total: null });

    expect(screen.queryByText(/^\d+\/\d+$/)).not.toBeInTheDocument();
  });

  it("should hide prev and next entirely when there is neither", () => {
    renderComponent({ prevSnapshotId: null, nextSnapshotId: null });

    expect(screen.queryByRole("button", { name: /prev/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /next/i })).not.toBeInTheDocument();
  });

  it("should label the sidebar toggle as expand when the sidebar is collapsed", () => {
    renderComponent({ sidebarCollapsed: true });

    expect(screen.getByRole("button", { name: /expand sidebar/i })).toBeVisible();
  });

  it("should label the sidebar toggle as collapse when the sidebar is expanded", () => {
    renderComponent({ sidebarCollapsed: false });

    expect(screen.getByRole("button", { name: /collapse sidebar/i })).toBeVisible();
  });

  it("should not show the rebuild button when the snapshot cannot be rebuilt", () => {
    renderComponent({ snapshot: { ...snapshot, isRebuildable: false } });

    expect(screen.queryByRole("button", { name: /^rebuild$/i })).not.toBeInTheDocument();
  });

  it("should not show the rebuild button to a viewer", () => {
    renderComponent({ snapshot: { ...snapshot, isRebuildable: true }, canReview: false });

    expect(screen.queryByRole("button", { name: /^rebuild$/i })).not.toBeInTheDocument();
  });

  it("should show the rebuild button for an errored snapshot, which has nothing to review", () => {
    renderComponent({
      snapshot: { ...snapshot, status: "error", isRebuildable: true, isReviewable: false },
    });

    expect(screen.getByRole("button", { name: /^rebuild$/i })).toBeVisible();
    expect(screen.queryByRole("button", { name: /^approve$/i })).not.toBeInTheDocument();
  });

  it("should rebuild the snapshot and refresh when confirmed", async ({ user }) => {
    mockRebuild.mockResolvedValue([null, { ok: true }]);
    renderComponent({ snapshot: { ...snapshot, isRebuildable: true } });

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));
    expect(
      await screen.findByRole("alertdialog", { name: /rebuild this snapshot\?/i }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));

    expect(mockRebuild).toHaveBeenCalledWith({ buildId, snapshotIds: [snapshot.id] });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("should not rebuild the snapshot when the confirmation is dismissed", async ({ user }) => {
    renderComponent({ snapshot: { ...snapshot, isRebuildable: true } });

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));
    expect(
      await screen.findByRole("alertdialog", { name: /rebuild this snapshot\?/i }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: /keep as-is/i }));

    expect(mockRebuild).not.toHaveBeenCalled();
  });

  it("should show an inline error if the rebuild is refused", async ({ user }) => {
    mockRebuild.mockResolvedValue([createORPCError("CONFLICT"), undefined]);
    renderComponent({ snapshot: { ...snapshot, isRebuildable: true } });

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));
    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));

    expect(await screen.findByText("CONFLICT")).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("should link to the latest build from the menu when this snapshot's build is outdated", async ({
    user,
  }) => {
    renderComponent({
      latestBuildId,
      snapshot: { ...snapshot, isReviewable: false, isRebuildable: false },
    });

    await user.click(screen.getByRole("button", { name: "more snapshot actions" }));

    expect(await screen.findByRole("menuitem", { name: "view latest build" })).toHaveAttribute(
      "href",
      `/projects/${projectId}/builds/${latestBuildId}`,
    );
    expect(screen.queryByRole("menuitem", { name: "rebuild" })).not.toBeInTheDocument();
  });

  it("should rebuild the snapshot from the menu once confirmed", async ({ user }) => {
    mockRebuild.mockResolvedValue([null, { ok: true }]);
    renderComponent({ snapshot: { ...snapshot, isRebuildable: true } });

    await user.click(screen.getByRole("button", { name: "more snapshot actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "rebuild" }));
    expect(
      await screen.findByRole("alertdialog", { name: /rebuild this snapshot\?/i }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));

    expect(mockRebuild).toHaveBeenCalledWith({ buildId, snapshotIds: [snapshot.id] });
  });

  it("should not show the menu when there is nothing to offer", () => {
    renderComponent({ snapshot: { ...snapshot, imagePath: null }, diff: null });

    expect(screen.queryByRole("button", { name: "more snapshot actions" })).not.toBeInTheDocument();
  });

  it("should turn the diff off", async ({ user }) => {
    renderComponent();

    await user.click(screen.getByRole("switch"));

    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("should turn the diff off with shift+D", async ({ user }) => {
    renderComponent();

    await user.keyboard("{Shift>}D{/Shift}");

    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("should not show the diff switch when there is no diff image", () => {
    renderComponent({ diff: { ...diff, diffImagePath: null, baselineDiffImagePath: null } });

    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("should hide the diff from the menu", async ({ user }) => {
    renderComponent();

    await user.click(screen.getByRole("button", { name: "more snapshot actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "hide diff" }));

    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("should not offer zoom when the snapshot has no image", () => {
    renderComponent({ snapshot: { ...snapshot, imagePath: null } });

    expect(screen.queryByRole("button", { name: "zoom" })).not.toBeInTheDocument();
  });
});
