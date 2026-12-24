import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type PastDayStatsSchema } from "@ovr/api/contracts/stats";

import { orpc } from "@/lib/orpc/client";

import { OverviewStats } from "../OverviewStats";

const seedStats = (stats: PastDayStatsSchema) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(orpc.stats.getPastDay.queryKey(), stats);
  return queryClient;
};

const meta: Meta<typeof OverviewStats> = {
  title: "Web/OverviewStats",
  component: OverviewStats,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
  decorators: [
    (Story, { parameters }) => (
      <QueryClientProvider client={seedStats(parameters.stats)}>
        <main className="px-5 py-3 md:px-6 md:py-4 lg:px-10 lg:py-6">
          <Story />
        </main>
      </QueryClientProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof OverviewStats>;

export const Default: Story = {
  parameters: { stats: { buildCount: 48, snapshotCount: 12_840 } },
};

export const NoActivity: Story = {
  parameters: { stats: { buildCount: 0, snapshotCount: 0 } },
};

export const LargeCounts: Story = {
  parameters: { stats: { buildCount: 1_284, snapshotCount: 1_284_900 } },
};
