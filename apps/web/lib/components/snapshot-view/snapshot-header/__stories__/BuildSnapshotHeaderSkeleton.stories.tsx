import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { BuildSnapshotHeaderSkeleton } from "../BuildSnapshotHeader";

const meta: Meta<typeof BuildSnapshotHeaderSkeleton> = {
  title: "Web/Skeletons/SnapshotHeaderSkeleton",
  component: BuildSnapshotHeaderSkeleton,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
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
type Story = StoryObj<typeof BuildSnapshotHeaderSkeleton>;

export const Default: Story = {};
