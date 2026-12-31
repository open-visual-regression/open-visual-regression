import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type SnapshotDurationHistoryEntrySchema } from "@ovr/api/contracts/snapshots";

import { orpc } from "@/lib/orpc/client";
import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";

import { SnapshotDurationCard, SnapshotDurationCardSkeleton } from "../SnapshotDurationCard";

const ENTRIES = Array.from({ length: 50 }, (_, index): SnapshotDurationHistoryEntrySchema => ({
  id: `snapshot-${index + 1}`,
  buildId: `build-${index + 1}`,
  buildName: `Build ${index + 1}`,
  commitSha: `${index}a1b2c3d4e5f`.padEnd(40, "0"),
  createdAt: new Date(Date.UTC(2026, 5, 1, 12 + index * 9)).toISOString(),
  captureDurationMs: (index > 24 ? 1900 : 1100) + ((index * 137) % 300),
  medianCaptureDurationMs: 800 + ((index * 53) % 90),
}));

const seedDurationHistory = (entries: SnapshotDurationHistoryEntrySchema[]) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(
    orpc.snapshots.getDurationHistory.queryKey({
      input: { snapshotId: "snapshot-31", align: "center" },
    }),
    { snapshots: entries },
  );
  return queryClient;
};

const meta: Meta<typeof SnapshotDurationCard> = {
  title: "Web/SnapshotDurationCard",
  component: SnapshotDurationCard,
  tags: ["autodocs"],
  args: {
    projectId: "project-1",
    snapshotId: "snapshot-31",
    viewportName: "tablet",
    captureDurationMs: ENTRIES[30]?.captureDurationMs ?? null,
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
type Story = StoryObj<typeof SnapshotDurationCard>;

export const Default: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedDurationHistory(ENTRIES)}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const FewBuilds: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedDurationHistory(ENTRIES.slice(28, 31))}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const NoMedian: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider
        client={seedDurationHistory(
          ENTRIES.map((entry) => ({ ...entry, medianCaptureDurationMs: null })),
        )}
      >
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const NoDurations: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedDurationHistory([])}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const Loading: Story = {
  render: () => <SnapshotDurationCardSkeleton />,
};
