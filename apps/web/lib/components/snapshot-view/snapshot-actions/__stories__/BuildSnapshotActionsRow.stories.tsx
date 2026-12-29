import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";

import type { DiffSchema } from "@ovr/api/contracts/diffs";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";

import { SnapshotZoomProvider } from "../../snapshot-zoom/snapshot-zoom";
import { BuildSnapshotActionsRow } from "../BuildSnapshotActionsRow";

const meta: Meta<typeof BuildSnapshotActionsRow> = {
  title: "Web/BuildSnapshotActionsRow",
  component: BuildSnapshotActionsRow,
  tags: ["autodocs"],
  args: {
    backPath: "/snapshots",
    snapshotsPath: "/snapshots",
  },
  parameters: {
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
  decorators: [
    (Story, { parameters }) => (
      <SnapshotPreferencesProvider
        initialPreferences={{
          sidebarOpen: false,
          sidebarTab: "reviews",
          showDiff: true,
          ...parameters.preferences,
        }}
      >
        <SnapshotZoomProvider>
          <Story />
        </SnapshotZoomProvider>
      </SnapshotPreferencesProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof BuildSnapshotActionsRow>;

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
    commitSha: "abc1234567890",
    commitUrl: "https://github.com/acme/web/commit/abc1234567890",
  },
};

const prevSnapshotId = "019edfc7-e040-7492-86b2-ccfdc00cf6e4";
const nextSnapshotId = "019edfc7-e040-7492-86b2-ccfdc00cf6e5";

export const NeedsReview: Story = {
  args: {
    snapshot,
    diff,
    latestBuildId: null,
    adjacent: { prevSnapshotId, nextSnapshotId, position: 3, total: 5 },
    canReview: true,
    hasVoted: false,
  },
};

export const SidebarExpanded: Story = {
  args: NeedsReview.args,
  parameters: {
    preferences: { sidebarOpen: true },
    ovr: {
      viewports: ["desktop"],
    },
  },
};

export const Rebuildable: Story = {
  args: {
    ...NeedsReview.args,
    snapshot: { ...snapshot, isRebuildable: true },
  },
};

export const ErroredAndRebuildable: Story = {
  args: {
    ...NeedsReview.args,
    snapshot: { ...snapshot, status: "error", isRebuildable: true },
    diff: null,
  },
};

export const OutdatedBuild: Story = {
  args: {
    ...NeedsReview.args,
    snapshot: { ...snapshot, isReviewable: false },
    latestBuildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e6",
  },
};

export const MobileMenuOpen: Story = {
  args: {
    ...NeedsReview.args,
    snapshot: { ...snapshot, isRebuildable: true },
  },
  globals: { viewport: { value: "mobile1" } },
  parameters: {
    ovr: {
      viewports: ["mobile"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "more snapshot actions" }));

    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole("menuitem", { name: "rebuild" });
  },
};
