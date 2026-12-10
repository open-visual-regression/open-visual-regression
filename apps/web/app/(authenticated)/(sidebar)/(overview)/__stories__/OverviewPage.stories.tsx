import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type BuildSnapshotSchema } from "@ovr/api/contracts/snapshots";
import { mocks } from "@ovr/mocks";
import { BoxIcon, CameraIcon, FolderIcon } from "@ovr/ui/components/icon";
import { Typography } from "@ovr/ui/components/typography";

import { orpc } from "@/lib/orpc/client";
import { flaggedSnapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";

import { FlakySnapshotsSection } from "../../_components/FlakySnapshotsSection";
import { OverviewLinkCard } from "../../_components/OverviewLinkCard";
import { OverviewPageShell } from "../../_components/OverviewPageShell";

const FLAKY_SNAPSHOTS: BuildSnapshotSchema[] = Array.from({ length: 8 }, (_, index) =>
  mocks.build.generateBuildSnapshot({
    id: `snapshot-${index + 1}`,
    buildId: "build-1",
    project: { id: "project-1", name: index % 2 === 0 ? "Storefront" : "Admin" },
    targetName: ["Primary", "Hero", "Checkout", "Avatar"][index % 4],
    targetTitle: ["Button", "Banner", "Form", "Profile"][index % 4],
    imagePath: index % 2 === 0 ? "new-desktop.png" : "diff-desktop.png",
    status: index % 3 === 0 ? "needs_review" : "unchanged",
    isFlaky: true,
    browser: "chromium",
    viewportWidth: 1280,
    viewportName: "desktop",
  }),
);

const seedFlakySnapshots = (snapshots: BuildSnapshotSchema[]) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(
    orpc.snapshots.list.infiniteKey(flaggedSnapshotsListInfiniteOptions("flaky")),
    {
      pages: [{ snapshots, total: snapshots.length, nextCursor: null }],
      pageParams: [undefined],
    },
  );
  return queryClient;
};

const OverviewPage = () => (
  <OverviewPageShell
    heading={
      <Typography variant="h1" as="h1">
        overview
      </Typography>
    }
    links={
      <>
        <OverviewLinkCard href="/projects" icon={FolderIcon} label="projects" />
        <OverviewLinkCard href="/builds" icon={BoxIcon} label="builds" />
        <OverviewLinkCard href="/snapshots" icon={CameraIcon} label="snapshots" />
      </>
    }
    carousels={<FlakySnapshotsSection />}
  />
);

const meta: Meta<typeof OverviewPage> = {
  title: "Web/OverviewPage",
  component: OverviewPage,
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
      <main className="px-5 py-3 md:px-6 md:py-4 lg:px-10 lg:py-6">
        <Story />
      </main>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof OverviewPage>;

export const Default: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedFlakySnapshots(FLAKY_SNAPSHOTS)}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};

export const NoFlakySnapshots: Story = {
  decorators: [
    (Story) => (
      <QueryClientProvider client={seedFlakySnapshots([])}>
        <Story />
      </QueryClientProvider>
    ),
  ],
};
