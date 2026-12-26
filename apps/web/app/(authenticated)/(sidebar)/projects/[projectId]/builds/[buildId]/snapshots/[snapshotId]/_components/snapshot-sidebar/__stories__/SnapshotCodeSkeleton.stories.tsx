import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SnapshotCodeSkeleton } from "../SnapshotCode";

const meta: Meta<typeof SnapshotCodeSkeleton> = {
  title: "Web/Skeletons/SnapshotCodeSkeleton",
  component: SnapshotCodeSkeleton,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="w-120 p-3">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof SnapshotCodeSkeleton>;

export const Default: Story = {};
