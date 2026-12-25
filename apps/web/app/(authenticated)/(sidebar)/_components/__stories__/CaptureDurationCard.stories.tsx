import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {
  type CaptureDurationPercentiles,
  type GetCaptureDurationsOutputSchema,
} from "@ovr/api/contracts/snapshots";

import { orpc } from "@/lib/orpc/client";

import { CaptureDurationCard } from "../CaptureDurationCard";

const FIRST_DAY_MS = Date.UTC(2026, 0, 5);
const DAY_MS = 24 * 60 * 60 * 1000;

const createDays = (getPercentiles: (index: number) => CaptureDurationPercentiles | null) =>
  Array.from({ length: 30 }, (_, index) => ({
    startsAt: new Date(FIRST_DAY_MS + index * DAY_MS).toISOString(),
    percentiles: getPercentiles(index),
  }));

const getSlowdown = (index: number): CaptureDurationPercentiles => {
  const isSlow = index >= 21;

  return {
    p50: (isSlow ? 640 : 540) + (index % 4) * 10,
    p90: (isSlow ? 1300 : 910) + (index % 3) * 30,
    p99: (isSlow ? 7200 : 2900) + (index % 5) * 100,
  };
};

const seedCaptureDurations = (captureDurations: GetCaptureDurationsOutputSchema) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(orpc.snapshots.getCaptureDurations.queryKey(), captureDurations);
  return queryClient;
};

const meta: Meta<typeof CaptureDurationCard> = {
  title: "Web/CaptureDurationCard",
  component: CaptureDurationCard,
  tags: ["autodocs"],
  parameters: {
    ovr: {
      viewports: ["desktop", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof CaptureDurationCard>;

export const Default: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider
        client={seedCaptureDurations({
          overall: { p50: 570, p90: 960, p99: 5900 },
          days: createDays(getSlowdown),
        })}
      >
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const FirstDay: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider
        client={seedCaptureDurations({
          overall: { p50: 570, p90: 960, p99: 2900 },
          days: createDays((index) => (index === 29 ? { p50: 570, p90: 960, p99: 2900 } : null)),
        })}
      >
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const NoCaptures: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider
        client={seedCaptureDurations({ overall: null, days: createDays(() => null) })}
      >
        <Story />
      </QueryClientProvider>
    ),
  ],
};
