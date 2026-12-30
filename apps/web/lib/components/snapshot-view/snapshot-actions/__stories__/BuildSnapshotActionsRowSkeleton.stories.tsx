import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { BuildSnapshotActionsRowSkeleton } from "../BuildSnapshotActionsRow";

const meta: Meta<typeof BuildSnapshotActionsRowSkeleton> = {
  title: "Web/Skeletons/SnapshotActionsRowSkeleton",
  component: BuildSnapshotActionsRowSkeleton,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof BuildSnapshotActionsRowSkeleton>;

export const Default: Story = {};
