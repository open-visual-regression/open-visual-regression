import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { vi } from "vitest";

import { mocks } from "@ovr/mocks";
import { Toaster } from "@ovr/ui/components/sonner";

import { serverClient } from "@/lib/router";
import { createORPCError } from "@/lib/testing/orpc";
import { describe, expect, it, render, screen, waitFor, within } from "@/test-utils";

import { BuildHeader, type BuildHeaderProps } from "../BuildHeader";

vi.mock("@/lib/router");
vi.mock("next/navigation");

const mockBulkCastVote = vi.mocked(serverClient.diffs.bulkCastVote);
const mockCancel = vi.mocked(serverClient.builds.cancel);
const mockRebuild = vi.mocked(serverClient.builds.rebuild);
const mockRefresh = vi.mocked(useRouter)().refresh;
const mockPush = vi.mocked(useRouter)().push;

const renderComponent = ({
  build = mocks.build.generateBuild(),
  storybookHref = null,
  snapshotCounts = mocks.build.generateSnapshotCounts({
    unchanged: 3,
    needs_review: 2,
    error: 1,
    queued: 4,
  }),
  canReview = true,
}: Partial<BuildHeaderProps> = {}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <QueryClientProvider client={queryClient}>
      <BuildHeader
        build={build}
        snapshotCounts={snapshotCounts}
        storybookHref={storybookHref}
        canReview={canReview}
      />
      <Toaster />
    </QueryClientProvider>,
  );
};

describe("BuildHeader", () => {
  it("should render the SegmentedProgress segments with the correct counts", () => {
    renderComponent({ build: mocks.build.generateBuild({ status: "needs_review" }) });

    expect(screen.getByText("10 snapshots")).toBeVisible();
    expect(screen.getByRole("listitem", { name: "3 unchanged" })).toBeVisible();
    expect(screen.getByRole("listitem", { name: "2 needs review" })).toBeVisible();
    expect(screen.getByRole("listitem", { name: "1 error" })).toBeVisible();
    expect(screen.getByRole("listitem", { name: "4 queued" })).toBeVisible();
  });

  it("should show a branch build's branch alongside the main build it was compared to", () => {
    const build = mocks.build.generateBuild({
      branch: "feature/empty-state",
      branchUrl: "https://github.com/acme/web/tree/feature/empty-state",
      baseBuild: { id: "0196f1c2-7a3b-7c4d-8e5f-6a7b8c9d0e1f", commitSha: "c0ffee1d2e3f" },
    });

    renderComponent({ build });

    expect(
      screen.getByRole("group", { name: "feature/empty-state compared to main @ c0ffee1" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "main @ c0ffee1" })).toHaveAttribute(
      "href",
      `/projects/${build.project.id}/builds/0196f1c2-7a3b-7c4d-8e5f-6a7b8c9d0e1f`,
    );
    expect(screen.getByRole("link", { name: "feature/empty-state" })).toHaveAttribute(
      "href",
      "https://github.com/acme/web/tree/feature/empty-state",
    );
  });

  it("should show a stacked build alongside its parent build", () => {
    const build = mocks.build.generateBuild({
      branch: "feature/b",
      baseBuild: { id: "0196f1c2-7a3b-7c4d-8e5f-6a7b8c9d0e1f", commitSha: "c0ffee1d2e3f" },
      parent: {
        branch: "feature/without-a-build",
        branchUrl: null,
        status: "resolved",
        fallbackReason: null,
        build: {
          id: "0196f1c2-7a3b-7c4d-8e5f-6a7b8c9d0e2f",
          branch: "feature/a",
          commitSha: "beef0001d2e3f",
        },
      },
    });

    renderComponent({ build });

    const branches = screen.getByRole("group", {
      name: "feature/b compared to feature/a @ beef000",
    });
    expect(within(branches).getByRole("link", { name: "feature/a @ beef000" })).toHaveAttribute(
      "href",
      `/projects/${build.project.id}/builds/0196f1c2-7a3b-7c4d-8e5f-6a7b8c9d0e2f`,
    );
  });

  it("should say which branch's build a stacked build waits for", async ({ user }) => {
    const build = mocks.build.generateBuild({
      branch: "feature/b",
      status: "processing",
      parent: {
        branch: "feature/a",
        branchUrl: null,
        status: "waiting",
        fallbackReason: null,
        build: null,
      },
    });

    renderComponent({ build });

    const branches = screen.getByRole("group", { name: "feature/b compared to feature/a" });
    await user.hover(within(branches).getByRole("button", { name: "why this build is waiting" }));

    expect(await screen.findByRole("dialog")).toHaveAccessibleDescription(
      "This build is waiting for the feature/a build's snapshots to compare to.",
    );
  });

  it("should say why a stacked build was compared to main", async ({ user }) => {
    const build = mocks.build.generateBuild({
      branch: "feature/b",
      parent: {
        branch: "feature/a",
        branchUrl: null,
        status: "resolved",
        fallbackReason: "build_failed",
        build: null,
      },
    });

    renderComponent({ build });

    const branches = screen.getByRole("group", { name: "feature/b compared to main" });
    await user.hover(
      within(branches).getByRole("button", { name: "why this build was compared to main" }),
    );

    expect(await screen.findByRole("dialog")).toHaveAccessibleDescription(
      "This build was compared to main because the feature/a build failed or was canceled.",
    );
  });

  it("should say a branch build was compared to main when it has no merge base", () => {
    renderComponent({
      build: mocks.build.generateBuild({ branch: "feature/empty-state", baseBuild: null }),
    });

    expect(
      screen.getByRole("group", { name: "feature/empty-state compared to main" }),
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: /^main/ })).not.toBeInTheDocument();
  });

  it("should link main to the provider's main branch page when it has no merge base", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        branch: "feature/empty-state",
        baseBuild: null,
        mainBranchUrl: "https://github.com/acme/web/tree/main",
      }),
    });

    expect(screen.getByRole("link", { name: "main" })).toHaveAttribute(
      "href",
      "https://github.com/acme/web/tree/main",
    );
  });

  it("should show only the branch for a build on the main branch", () => {
    renderComponent({ build: mocks.build.generateBuild({ branch: "main", baseBuild: null }) });

    expect(screen.queryByRole("group", { name: /compared to/ })).not.toBeInTheDocument();
    expect(screen.getByText("main")).toBeVisible();
  });

  it("should hide both bulk actions when there are no reviewable snapshots", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "needs_review" }),
      snapshotCounts: mocks.build.generateSnapshotCounts({ unchanged: 3, error: 1, queued: 4 }),
    });

    expect(screen.queryByRole("button", { name: /approve all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject all/i })).not.toBeInTheDocument();
  });

  it("should enable reject all when every reviewable snapshot is already approved", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "approved" }),
      snapshotCounts: mocks.build.generateSnapshotCounts({
        unchanged: 3,
        approved: 2,
        error: 1,
        queued: 4,
      }),
    });

    expect(screen.getByRole("button", { name: /^approved$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^reject all$/i })).toBeEnabled();
  });

  it("should enable approve all when at least one snapshot is rejected but others are still approved", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "rejected" }),
      snapshotCounts: mocks.build.generateSnapshotCounts({
        unchanged: 3,
        approved: 1,
        rejected: 1,
        error: 1,
        queued: 4,
      }),
    });

    expect(screen.getByRole("button", { name: /^rejected$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^approve all$/i })).toBeEnabled();
  });

  it("should approve all needs-review snapshots", async ({ user }) => {
    mockBulkCastVote.mockResolvedValue([null, undefined]);
    const build = mocks.build.generateBuild({ status: "needs_review" });
    renderComponent({ build });

    await user.click(screen.getByRole("button", { name: /approve all/i }));

    expect(mockBulkCastVote).toHaveBeenCalledWith({ buildId: build.id, vote: "approve" });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("should reject all needs-review snapshots", async ({ user }) => {
    mockBulkCastVote.mockResolvedValue([null, undefined]);
    const build = mocks.build.generateBuild({ status: "needs_review" });
    renderComponent({ build });

    await user.click(screen.getByRole("button", { name: /^reject all$/i }));

    expect(mockBulkCastVote).toHaveBeenCalledWith({ buildId: build.id, vote: "reject" });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("should show an error toast if approving all fails", async ({ user }) => {
    mockBulkCastVote.mockResolvedValue([createORPCError("INTERNAL_SERVER_ERROR"), undefined]);
    renderComponent({ build: mocks.build.generateBuild({ status: "needs_review" }) });

    await user.click(screen.getByRole("button", { name: /approve all/i }));

    expect(await screen.findByText("INTERNAL_SERVER_ERROR")).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("should show an error toast if rejecting all fails", async ({ user }) => {
    mockBulkCastVote.mockResolvedValue([createORPCError("INTERNAL_SERVER_ERROR"), undefined]);
    renderComponent({ build: mocks.build.generateBuild({ status: "needs_review" }) });

    await user.click(screen.getByRole("button", { name: /^reject all$/i }));

    expect(await screen.findByText("INTERNAL_SERVER_ERROR")).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("should show approve all as disabled and labeled when the build is already approved", () => {
    renderComponent({ build: mocks.build.generateBuild({ status: "approved" }) });

    expect(screen.getByRole("button", { name: /^approved$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^reject all$/i })).toBeEnabled();
  });

  it("should show the error alert when the build has an error message", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        status: "error",
        errorMessage: "Build failed: unable to connect to the test runner.",
      }),
      snapshotCounts: mocks.build.generateSnapshotCounts(),
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Build failed: unable to connect to the test runner.",
    );
  });

  it("should hide the bulk review actions when the build is not reviewable, even with reviewable snapshots", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        status: "error",
        errorMessage: "One or more snapshots failed to diff against their baseline",
        isReviewable: false,
      }),
      snapshotCounts: mocks.build.generateSnapshotCounts({ needs_review: 30, error: 3 }),
    });

    expect(screen.queryByRole("button", { name: /approve all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject all/i })).not.toBeInTheDocument();
  });

  it("should link to the latest build on the branch when this build is not the latest", () => {
    const build = mocks.build.generateBuild({
      status: "needs_review",
      isRebuildable: false,
      isReviewable: false,
      latestBuildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e2",
    });

    renderComponent({ build, canReview: false });

    expect(screen.getByRole("link", { name: /view latest build/i })).toHaveAttribute(
      "href",
      `/projects/${build.project.id}/builds/019edfc7-e040-7492-86b2-ccfdc00cf6e2`,
    );
  });

  it("should not link to a latest build when this build is the latest", () => {
    renderComponent({ build: mocks.build.generateBuild({ latestBuildId: null }) });

    expect(screen.queryByRole("link", { name: /view latest build/i })).not.toBeInTheDocument();
  });

  it("should not show the error alert when the build has no error message", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "needs_review", errorMessage: null }),
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("should show reject all as disabled and labeled when the build was rejected", () => {
    renderComponent({ build: mocks.build.generateBuild({ status: "rejected" }) });

    expect(screen.getByRole("button", { name: /^rejected$/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /^approve all$/i })).toBeEnabled();
  });

  it.each(["queued", "processing"] as const)(
    "should show the cancel build button instead of the bulk actions when the build is %s",
    (status) => {
      renderComponent({ build: mocks.build.generateBuild({ status, isReviewable: false }) });

      expect(screen.getByRole("button", { name: /cancel build/i })).toBeVisible();
      expect(screen.queryByRole("button", { name: /approve all/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /reject all/i })).not.toBeInTheDocument();
    },
  );

  it("should not show the cancel build button once the build has finished", () => {
    renderComponent({ build: mocks.build.generateBuild({ status: "needs_review" }) });

    expect(screen.queryByRole("button", { name: /cancel build/i })).not.toBeInTheDocument();
  });

  it("should cancel the build when confirmed", async ({ user }) => {
    mockCancel.mockResolvedValue([null, { ok: true }]);
    const build = mocks.build.generateBuild({ status: "processing" });
    renderComponent({ build });

    await user.click(screen.getByRole("button", { name: /cancel build/i }));
    expect(await screen.findByRole("alertdialog", { name: /cancel build\?/i })).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^cancel build$/i }));

    expect(mockCancel).toHaveBeenCalledWith({ buildId: build.id });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("should not cancel the build when the confirmation is dismissed", async ({ user }) => {
    renderComponent({ build: mocks.build.generateBuild({ status: "processing" }) });

    await user.click(screen.getByRole("button", { name: /cancel build/i }));
    expect(await screen.findByRole("alertdialog", { name: /cancel build\?/i })).toBeVisible();

    await user.click(screen.getByRole("button", { name: /keep building/i }));

    expect(mockCancel).not.toHaveBeenCalled();
  });

  it("should show an error toast if canceling fails", async ({ user }) => {
    mockCancel.mockResolvedValue([createORPCError("INTERNAL_SERVER_ERROR"), undefined]);
    renderComponent({ build: mocks.build.generateBuild({ status: "processing" }) });

    await user.click(screen.getByRole("button", { name: /cancel build/i }));
    await user.click(screen.getByRole("button", { name: /^cancel build$/i }));

    expect(await screen.findByText("INTERNAL_SERVER_ERROR")).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("should not show the rebuild button when the build is not rebuildable", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "needs_review", isRebuildable: false }),
    });

    expect(screen.queryByRole("button", { name: /^rebuild$/i })).not.toBeInTheDocument();
  });

  it("should not show the rebuild button while the build is still queued or processing", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "processing", isRebuildable: true }),
    });

    expect(screen.queryByRole("button", { name: /^rebuild$/i })).not.toBeInTheDocument();
  });

  it("should show the rebuild button alongside the review actions", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "needs_review", isRebuildable: true }),
    });

    expect(screen.getByRole("button", { name: /^rebuild$/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /approve all/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^reject all$/i })).toBeVisible();
  });

  it("should show the rebuild button for a rebuildable build with a processing error, even without reviewable snapshots", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        status: "error",
        errorMessage: "One or more snapshots failed to diff against their baseline",
        isRebuildable: true,
        isReviewable: true,
      }),
      snapshotCounts: mocks.build.generateSnapshotCounts({ error: 3 }),
    });

    expect(screen.getByRole("button", { name: /^rebuild$/i })).toBeVisible();
    expect(screen.queryByRole("button", { name: /approve all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject all/i })).not.toBeInTheDocument();
  });

  it("should show the rebuild button for a rebuildable canceled build", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "canceled", isRebuildable: true }),
    });

    expect(screen.getByRole("button", { name: /^rebuild$/i })).toBeVisible();
  });

  it("should rebuild the build and go to the new build's page when confirmed", async ({ user }) => {
    mockRebuild.mockResolvedValue([null, { buildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e2" }]);
    const build = mocks.build.generateBuild({ status: "needs_review", isRebuildable: true });
    renderComponent({ build });

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));
    expect(await screen.findByRole("alertdialog", { name: /rebuild\?/i })).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));

    expect(mockRebuild).toHaveBeenCalledWith({ buildId: build.id });
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith(
        `/projects/${build.project.id}/builds/019edfc7-e040-7492-86b2-ccfdc00cf6e2`,
      ),
    );
  });

  it("should offer the build's other actions from a menu on small screens", async ({ user }) => {
    const build = mocks.build.generateBuild({
      status: "needs_review",
      isRebuildable: true,
      latestBuildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e2",
    });
    renderComponent({ build, storybookHref: "/api/storybook/mock-build/index.html" });

    await user.click(screen.getByRole("button", { name: "more build actions" }));

    expect(await screen.findByRole("menuitem", { name: "view storybook" })).toHaveAttribute(
      "href",
      "/api/storybook/mock-build/index.html",
    );
    expect(screen.getByRole("menuitem", { name: "view latest build" })).toHaveAttribute(
      "href",
      `/projects/${build.project.id}/builds/019edfc7-e040-7492-86b2-ccfdc00cf6e2`,
    );
    expect(screen.getByRole("menuitem", { name: "rebuild" })).toBeVisible();
    expect(screen.queryByRole("menuitem", { name: "cancel build" })).not.toBeInTheDocument();
  });

  it("should rebuild from the menu once confirmed", async ({ user }) => {
    mockRebuild.mockResolvedValue([null, { buildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e2" }]);
    const build = mocks.build.generateBuild({ status: "needs_review", isRebuildable: true });
    renderComponent({ build });

    await user.click(screen.getByRole("button", { name: "more build actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "rebuild" }));
    expect(await screen.findByRole("alertdialog", { name: /rebuild\?/i })).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));

    expect(mockRebuild).toHaveBeenCalledWith({ buildId: build.id });
  });

  it("should offer to cancel a running build from the menu", async ({ user }) => {
    renderComponent({ build: mocks.build.generateBuild({ status: "processing" }) });

    await user.click(screen.getByRole("button", { name: "more build actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "cancel build" }));

    expect(await screen.findByRole("alertdialog", { name: /cancel build\?/i })).toBeVisible();
  });

  it("should not rebuild the build when the confirmation is dismissed", async ({ user }) => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "needs_review", isRebuildable: true }),
    });

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));
    expect(await screen.findByRole("alertdialog", { name: /rebuild\?/i })).toBeVisible();

    await user.click(screen.getByRole("button", { name: /keep as-is/i }));

    expect(mockRebuild).not.toHaveBeenCalled();
  });

  it("should show an inline error if rebuilding fails", async ({ user }) => {
    mockRebuild.mockResolvedValue([createORPCError("CONFLICT"), undefined]);
    renderComponent({
      build: mocks.build.generateBuild({ status: "needs_review", isRebuildable: true }),
    });

    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));
    await user.click(screen.getByRole("button", { name: /^rebuild$/i }));

    expect(await screen.findByText("CONFLICT")).toBeVisible();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("should show how long the build took, split into queue and processing time", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        queuedMs: 12_000,
        processingMs: 122_000,
        durationMs: 134_000,
      }),
    });

    expect(screen.getByText("took 2m 14s (12s queued, 2m 2s processing)")).toBeVisible();
  });

  it("should not show a duration while the build has no timings", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        status: "processing",
        queuedMs: null,
        processingMs: null,
        durationMs: null,
      }),
    });

    expect(screen.queryByRole("img", { name: /build duration/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/^took /)).not.toBeInTheDocument();
  });

  it("should show who canceled the build", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "canceled", canceledBy: "Jordan Lee" }),
    });

    expect(screen.getByText(/canceled by Jordan Lee/i)).toBeVisible();
  });

  it("should attribute the cancellation to the system when no user canceled it", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "canceled", canceledBy: null }),
    });

    expect(screen.getByText(/canceled by the system/i)).toBeVisible();
  });

  it("should not render the review or cancel actions when the build is canceled", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "canceled", isReviewable: false }),
    });

    expect(screen.queryByRole("button", { name: /approve all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel build/i })).not.toBeInTheDocument();
  });

  it("should not render the review actions for a viewer", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "needs_review" }),
      canReview: false,
    });

    expect(screen.queryByRole("button", { name: /approve all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject all/i })).not.toBeInTheDocument();
  });

  it("should not render the cancel action for a viewer", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "processing" }),
      canReview: false,
    });

    expect(screen.queryByRole("button", { name: /cancel build/i })).not.toBeInTheDocument();
  });

  it("should not render the rebuild action for a viewer", () => {
    renderComponent({
      build: mocks.build.generateBuild({ status: "needs_review", isRebuildable: true }),
      canReview: false,
    });

    expect(screen.queryByRole("button", { name: /^rebuild$/i })).not.toBeInTheDocument();
  });

  it("should render the view storybook link when a storybook build exists", () => {
    renderComponent({ storybookHref: "/api/storybook/mock-build/index.html" });

    expect(screen.getByRole("link", { name: /view storybook/i })).toBeVisible();
  });

  it("should not render the view storybook link when there is no storybook build", () => {
    renderComponent({ storybookHref: null });

    expect(screen.queryByRole("link", { name: /view storybook/i })).not.toBeInTheDocument();
  });

  it("should link to the commit on the provider when a git integration is configured", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        commitSha: "abc1234def",
        commitUrl: "https://github.com/acme/web/commit/abc1234def",
      }),
    });

    expect(screen.getByRole("link", { name: /view commit/i })).toHaveAttribute(
      "href",
      "https://github.com/acme/web/commit/abc1234def",
    );
  });

  it("should not render the view commit link when there is no git integration", () => {
    renderComponent({
      build: mocks.build.generateBuild({ commitSha: "abc1234def", commitUrl: null }),
    });

    expect(screen.queryByRole("link", { name: /view commit/i })).not.toBeInTheDocument();
  });

  it("should offer the commit from the menu on small screens", async ({ user }) => {
    renderComponent({
      build: mocks.build.generateBuild({
        commitSha: "abc1234def",
        commitUrl: "https://github.com/acme/web/commit/abc1234def",
      }),
    });

    await user.click(screen.getByRole("button", { name: "more build actions" }));

    expect(await screen.findByRole("menuitem", { name: "view commit" })).toHaveAttribute(
      "href",
      "https://github.com/acme/web/commit/abc1234def",
    );
  });

  it("should link to the pull request on the provider when a git integration is configured", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        pullRequestNumber: 42,
        pullRequestUrl: "https://github.com/acme/web/pull/42",
      }),
    });

    expect(screen.getByRole("link", { name: /view pull request/i })).toHaveAttribute(
      "href",
      "https://github.com/acme/web/pull/42",
    );
  });

  it("should not render the view pull request link when there is no git integration", () => {
    renderComponent({
      build: mocks.build.generateBuild({ pullRequestNumber: 42, pullRequestUrl: null }),
    });

    expect(screen.queryByRole("link", { name: /view pull request/i })).not.toBeInTheDocument();
  });

  it("should offer the pull request from the menu on small screens", async ({ user }) => {
    renderComponent({
      build: mocks.build.generateBuild({
        pullRequestNumber: 42,
        pullRequestUrl: "https://github.com/acme/web/pull/42",
      }),
    });

    await user.click(screen.getByRole("button", { name: "more build actions" }));

    expect(await screen.findByRole("menuitem", { name: "view pull request" })).toHaveAttribute(
      "href",
      "https://github.com/acme/web/pull/42",
    );
  });

  it("should link the branch to the provider's branch page when a git integration is configured", () => {
    renderComponent({
      build: mocks.build.generateBuild({
        branch: "main",
        branchUrl: "https://github.com/acme/web/tree/main",
      }),
    });

    expect(screen.getByRole("link", { name: "main" })).toHaveAttribute(
      "href",
      "https://github.com/acme/web/tree/main",
    );
  });

  it("should render the branch as plain text when there is no git integration", () => {
    renderComponent({
      build: mocks.build.generateBuild({ branch: "main", branchUrl: null }),
    });

    expect(screen.getByText("main")).toBeVisible();
    expect(screen.queryByRole("link", { name: "main" })).not.toBeInTheDocument();
  });
});
