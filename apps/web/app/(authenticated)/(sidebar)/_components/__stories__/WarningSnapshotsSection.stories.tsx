import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type BuildSnapshotSchema } from "@ovr/api/contracts/snapshots";
import { mocks } from "@ovr/mocks";

import { orpc } from "@/lib/orpc/client";
import { warningSnapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";

import { WarningSnapshotsSection } from "../WarningSnapshotsSection";

const WARNING_SNAPSHOTS: BuildSnapshotSchema[] = Array.from({ length: 14 }, (_, index) =>
  mocks.build.generateBuildSnapshot({
    id: `snapshot-${index + 1}`,
    buildId: "build-1",
    project: { id: "project-1", name: index % 2 === 0 ? "Storefront" : "Admin" },
    targetName: ["Primary", "Hero", "Checkout", "Avatar"][index % 4],
    targetTitle: ["Button", "Banner", "Form", "Profile"][index % 4],
    imagePath: index % 2 === 0 ? "new-desktop.png" : "diff-desktop.png",
    status: index % 3 === 0 ? "needs_review" : "unchanged",
    hasUncaughtPageError: true,
    browser: "chromium",
    viewportWidth: 1280,
    viewportName: "desktop",
  }),
);

const seedWarningSnapshots = (snapshots: BuildSnapshotSchema[]) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(orpc.snapshots.list.infiniteKey(warningSnapshotsListInfiniteOptions()), {
    pages: [{ snapshots, total: snapshots.length, nextCursor: null }],
    pageParams: [undefined],
  });
  return queryClient;
};

const meta: Meta<typeof WarningSnapshotsSection> = {
  title: "Web/WarningSnapshotsSection",
  component: WarningSnapshotsSection,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    nextjs: {
      appDirectory: true,
      navigation: { pathname: "/" },
    },
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedWarningSnapshots(WARNING_SNAPSHOTS)}>
        <main className="px-5 py-3 md:px-6 md:py-4 lg:px-10 lg:py-6">
          <Story />
        </main>
      </QueryClientProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof WarningSnapshotsSection>;

export const Default: Story = {};
