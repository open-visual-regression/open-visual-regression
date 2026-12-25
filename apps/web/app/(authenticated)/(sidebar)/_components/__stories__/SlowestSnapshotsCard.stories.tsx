import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type SlowSnapshotSchema } from "@ovr/api/contracts/snapshots";

import { orpc } from "@/lib/orpc/client";

import { SlowestSnapshotsCard, SlowestSnapshotsCardSkeleton } from "../SlowestSnapshotsCard";

const NAMES = [
  ["Reports Table", "Ten Thousand Rows"],
  ["Onboarding", "Step Transition"],
  [
    "Marketing/Landing Page/Sections/Above The Fold/Hero Carousel With Video Background",
    "Autoplay With Captions, Reduced Motion Off And A Very Long Name That Runs Out Of Room",
  ],
  ["Product Gallery", "Zoomed Image"],
  ["Checkout", "Address Lookup"],
] as const;

const DURATIONS_MS = [30_112, 12_480, 3431, 2790, 2193, 2120, 1980, 1240, 1180, 1164, 980, 947];

const SLOW_SNAPSHOTS: SlowSnapshotSchema[] = DURATIONS_MS.map((captureDurationMs, index) => ({
  id: `snapshot-${index + 1}`,
  buildId: "build-1",
  project: { id: "project-1", name: index % 2 === 0 ? "Storefront" : "Admin" },
  targetTitle: NAMES[index % NAMES.length]![0],
  targetName: NAMES[index % NAMES.length]![1],
  browser: "chromium",
  viewportWidth: index % 3 === 2 ? 375 : 1280,
  viewportName: index % 3 === 2 ? "mobile" : "desktop",
  captureDurationMs,
  recentCaptureDurationsMs: Array.from({ length: 20 }, (_, capture) =>
    Math.round(
      captureDurationMs * (index % 4 === 1 && capture < 12 ? 0.4 : 1 - (capture % 3) / 50),
    ),
  ),
}));

const seedSlowestSnapshots = (snapshots: SlowSnapshotSchema[]) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(orpc.snapshots.listSlowest.queryKey(), { snapshots });
  return queryClient;
};

const meta: Meta<typeof SlowestSnapshotsCard> = {
  title: "Web/SlowestSnapshotsCard",
  component: SlowestSnapshotsCard,
  tags: ["autodocs"],
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: "/" },
    },
    ovr: {
      viewports: ["desktop", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof SlowestSnapshotsCard>;

export const Default: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedSlowestSnapshots(SLOW_SNAPSHOTS)}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const FirstCapture: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider
        client={seedSlowestSnapshots(
          SLOW_SNAPSHOTS.slice(0, 2).map((snapshot) => ({
            ...snapshot,
            recentCaptureDurationsMs: [snapshot.captureDurationMs],
          })),
        )}
      >
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const NoSnapshots: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedSlowestSnapshots([])}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const Loading: Story = {
  render: () => <SlowestSnapshotsCardSkeleton />,
};
