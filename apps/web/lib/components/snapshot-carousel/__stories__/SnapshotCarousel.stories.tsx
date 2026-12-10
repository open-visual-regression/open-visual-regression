import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { type BuildSnapshotSchema } from "@ovr/api/contracts/snapshots";
import { mocks } from "@ovr/mocks";

import { SnapshotCard, SnapshotCardSkeleton } from "@/lib/components/snapshot-grid/SnapshotCard";

import { SnapshotCarousel, SnapshotCarouselSkeleton } from "../SnapshotCarousel";

const PAGE_SIZE = 12;
const PAGE_COUNT = 3;

const generateSnapshots = (start: number, count: number): BuildSnapshotSchema[] =>
  Array.from({ length: count }, (_, index) =>
    mocks.build.generateBuildSnapshot({
      id: `snapshot-${start + index + 1}`,
      buildId: "build-1",
      project: { id: "project-1", name: "Storefront" },
      targetName: `snapshot ${start + index + 1}`,
      targetTitle: "Button",
      imagePath: index % 2 === 0 ? "new-desktop.png" : "diff-desktop.png",
      status: index % 3 === 0 ? "needs_review" : "unchanged",
      isFlaky: true,
      browser: "chromium",
      viewportWidth: 1280,
      viewportName: "desktop",
    }),
  );

type FlakySnapshotCarouselProps = {
  snapshots: BuildSnapshotSchema[];
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
};

const FlakySnapshotCarousel = ({
  snapshots,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: FlakySnapshotCarouselProps) => (
  <SnapshotCarousel
    heading="flaky snapshots"
    items={snapshots}
    getKey={(snapshot) => snapshot.id}
    renderItem={(snapshot) => <SnapshotCard snapshot={snapshot} showProject />}
    skeleton={<SnapshotCardSkeleton showProject />}
    emptyMessage="no flaky snapshots"
    hasNextPage={hasNextPage}
    isFetchingNextPage={isFetchingNextPage}
    onLoadMore={onLoadMore}
  />
);

const ServerPagedCarousel = () => {
  const [snapshots, setSnapshots] = useState(() => generateSnapshots(0, PAGE_SIZE));
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false);
  const hasNextPage = snapshots.length < PAGE_SIZE * PAGE_COUNT;

  const handleLoadMore = () => {
    setIsFetchingNextPage(true);
    setTimeout(() => {
      setSnapshots((current) => [...current, ...generateSnapshots(current.length, PAGE_SIZE)]);
      setIsFetchingNextPage(false);
    }, 300);
  };

  return (
    <FlakySnapshotCarousel
      snapshots={snapshots}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      onLoadMore={handleLoadMore}
    />
  );
};

const meta: Meta<typeof SnapshotCarousel> = {
  title: "Web/SnapshotCarousel",
  component: SnapshotCarousel,
  tags: ["autodocs"],
  parameters: {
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
      <div className="p-6">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof SnapshotCarousel>;

export const Default: Story = {
  render: () => <FlakySnapshotCarousel snapshots={generateSnapshots(0, PAGE_SIZE)} />,
};

export const LoadingNextPage: Story = {
  render: () => (
    <FlakySnapshotCarousel
      snapshots={generateSnapshots(0, 4)}
      hasNextPage
      isFetchingNextPage
      onLoadMore={() => {}}
    />
  ),
};

export const PagesThroughEverySnapshot: Story = {
  render: () => <ServerPagedCarousel />,
  parameters: {
    ovr: { skip: true },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const previous = canvas.getByRole("button", { name: "previous flaky snapshots" });
    const next = canvas.getByRole("button", { name: "next flaky snapshots" });

    await waitFor(() => expect(next).toBeEnabled());
    await expect(previous).toBeDisabled();

    await waitFor(
      async () => {
        if (!next.hasAttribute("disabled")) {
          await userEvent.click(next);
        }
        await expect(
          canvas.getByRole("link", { name: new RegExp(`snapshot ${PAGE_SIZE * PAGE_COUNT},`) }),
        ).toBeInTheDocument();
        await expect(next).toBeDisabled();
      },
      { timeout: 10_000 },
    );

    await expect(previous).toBeEnabled();
  },
};

export const Empty: Story = {
  render: () => <FlakySnapshotCarousel snapshots={[]} />,
};

export const Skeleton: Story = {
  render: () => <SnapshotCarouselSkeleton skeleton={<SnapshotCardSkeleton showProject />} />,
};
