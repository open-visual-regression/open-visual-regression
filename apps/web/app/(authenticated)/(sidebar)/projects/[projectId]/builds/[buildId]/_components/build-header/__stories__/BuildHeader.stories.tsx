import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";

import type { BuildDetailSchema } from "@ovr/api/contracts/builds";
import { mocks } from "@ovr/mocks";

import { BuildHeader } from "../BuildHeader";

const meta: Meta<typeof BuildHeader> = {
  title: "Web/BuildHeader",
  component: BuildHeader,
  tags: ["autodocs"],
  args: {
    storybookHref: "/api/storybook/mock-build/index.html",
    canReview: true,
  },
  parameters: {
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof BuildHeader>;

const snapshotCounts = mocks.build.generateSnapshotCounts({
  unchanged: 3,
  auto_approved: 2,
  approved: 1,
  needs_review: 2,
  error: 1,
  queued: 3,
  processing: 1,
});

const buildOverrides: Partial<BuildDetailSchema> = {
  name: "Add empty state to projects table",
  branch: "feature/a-very-long-branch-name-that-should-be-truncated",
  baseBuild: {
    id: "0196f1c2-7a3b-7c4d-8e5f-6a7b8c9d0e1f",
    commitSha: "c0ffee1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b",
  },
  commitSha: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0",
  author: "Jordan Lee",
  createdAt: "2026-06-20T12:00:00.000Z",
};

export const NeedsReview: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
    }),
    snapshotCounts,
  },
};

export const SecondRun: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
      runNumber: 2,
    }),
    snapshotCounts,
  },
};

export const Rebuildable: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
      isRebuildable: true,
      isReviewable: true,
    }),
    snapshotCounts,
  },
};

export const Superseded: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
      isRebuildable: false,
      isReviewable: false,
      latestBuildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e2",
    }),
    snapshotCounts,
  },
};

export const Viewer: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
    }),
    snapshotCounts,
    canReview: false,
  },
};

export const AutoApproved: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "auto_approved",
    }),
    snapshotCounts,
  },
};

export const Approved: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "approved",
    }),
    snapshotCounts,
  },
};

export const Rejected: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "rejected",
    }),
    snapshotCounts,
  },
};

export const Errored: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "error",
      errorMessage: "Build failed: unable to connect to the test runner.",
    }),
    snapshotCounts: mocks.build.generateSnapshotCounts(),
  },
};

export const ErroredWithFailedSnapshots: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "error",
      errorMessage: "Some snapshots encountered an error",
    }),
    snapshotCounts: mocks.build.generateSnapshotCounts({ unchanged: 4, error: 3 }),
  },
};

export const Canceled: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "canceled",
      canceledBy: "Alex Kim",
    }),
    snapshotCounts: mocks.build.generateSnapshotCounts({
      unchanged: 2,
      auto_approved: 1,
      canceled: 4,
    }),
  },
};

export const Processing: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "processing",
    }),
    snapshotCounts: mocks.build.generateSnapshotCounts({ unchanged: 1, queued: 4, processing: 2 }),
  },
};

export const WithGitIntegration: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
      branchUrl:
        "https://github.com/acme/web/tree/feature/a-very-long-branch-name-that-should-be-truncated",
      commitUrl: "https://github.com/acme/web/commit/a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0",
      mainBranchUrl: "https://github.com/acme/web/tree/main",
      pullRequestNumber: 42,
      pullRequestUrl: "https://github.com/acme/web/pull/42",
    }),
    snapshotCounts,
  },
};

export const Stacked: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
      parent: {
        branch: "feature/another-very-long-branch-name-that-should-be-truncated",
        branchUrl: null,
        status: "resolved",
        fallbackReason: null,
        build: {
          id: "0196f1c2-7a3b-7c4d-8e5f-6a7b8c9d0e2f",
          branch: "feature/another-very-long-branch-name-that-should-be-truncated",
          commitSha: "beef0001d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7",
        },
      },
    }),
    snapshotCounts,
  },
};

export const StackedWaiting: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "processing",
      parent: {
        branch: "feature/add_empty_state_icon_to_the_snapshots_overview_page",
        branchUrl: null,
        status: "waiting",
        fallbackReason: null,
        build: null,
      },
    }),
    snapshotCounts,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "why this build is waiting" }));
  },
};

export const StackedComparedToMain: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
      parent: {
        branch: "feature/empty-state-icon",
        branchUrl: null,
        status: "resolved",
        fallbackReason: "build_failed",
        build: null,
      },
    }),
    snapshotCounts,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "why this build was compared to main" }),
    );
  },
};

export const MobileMenuOpen: Story = {
  args: {
    build: mocks.build.generateBuild({
      ...buildOverrides,
      status: "needs_review",
      isRebuildable: true,
      commitUrl: "https://github.com/acme/web/commit/a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0",
      pullRequestNumber: 42,
      pullRequestUrl: "https://github.com/acme/web/pull/42",
    }),
    snapshotCounts,
  },
  globals: { viewport: { value: "mobile1" } },
  parameters: {
    ovr: {
      viewports: ["mobile"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "more build actions" }));

    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole("menuitem", { name: "rebuild" });
  },
};
