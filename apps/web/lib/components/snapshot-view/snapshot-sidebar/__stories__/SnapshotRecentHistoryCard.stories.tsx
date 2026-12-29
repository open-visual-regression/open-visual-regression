import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {
  type SnapshotHistoryStatus,
  type SnapshotStatusHistoryEntrySchema,
} from "@ovr/api/contracts/snapshots";

import { orpc } from "@/lib/orpc/client";
import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";

import {
  SnapshotRecentHistoryCard,
  SnapshotRecentHistoryCardSkeleton,
} from "../SnapshotRecentHistoryCard";

const getStatus = (index: number): SnapshotHistoryStatus => {
  if (index % 17 === 5) {
    return "needs_review";
  }

  if (index % 13 === 9) {
    return "approved";
  }

  return index === 21 ? "error" : "unchanged";
};

const ENTRIES = Array.from({ length: 50 }, (_, index): SnapshotStatusHistoryEntrySchema => {
  const isMainBranch = index % 3 === 0;

  return {
    id: `snapshot-${index + 1}`,
    buildId: `build-${index + 1}`,
    buildName: `Build ${index + 1}`,
    commitSha: `${index}a1b2c3d4e5f`.padEnd(40, "0"),
    branch: isMainBranch ? "main" : "feature/cards",
    isMainBranch,
    createdAt: new Date(Date.UTC(2026, 5, 1, 12 + index * 9)).toISOString(),
    status: getStatus(index),
  };
});

const seedStatusHistory = (entries: SnapshotStatusHistoryEntrySchema[]) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(
    orpc.snapshots.getStatusHistory.queryKey({
      input: { snapshotId: "snapshot-31", align: "center" },
    }),
    { snapshots: entries },
  );
  return queryClient;
};

const meta: Meta<typeof SnapshotRecentHistoryCard> = {
  title: "Web/SnapshotRecentHistoryCard",
  component: SnapshotRecentHistoryCard,
  tags: ["autodocs"],
  args: {
    projectId: "project-1",
    snapshotId: "snapshot-31",
    align: "center",
  },
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: "/projects/project-1/builds/build-31/snapshots/snapshot-31" },
    },
    ovr: {
      viewports: ["desktop", "mobile"],
    },
  },
  decorators: [
    (Story) => (
      <SnapshotPreferencesProvider
        initialPreferences={{ sidebarOpen: true, sidebarTab: "insights", showDiff: true }}
      >
        <div className="w-full max-w-120 p-3">
          <Story />
        </div>
      </SnapshotPreferencesProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof SnapshotRecentHistoryCard>;

export const Default: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedStatusHistory(ENTRIES)}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const FewBuilds: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedStatusHistory(ENTRIES.slice(24, 31))}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const NoBuilds: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedStatusHistory([])}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const Loading: Story = {
  render: () => <SnapshotRecentHistoryCardSkeleton />,
};
