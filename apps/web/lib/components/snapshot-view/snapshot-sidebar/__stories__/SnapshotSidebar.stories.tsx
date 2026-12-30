import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SnapshotShell } from "../../snapshot-layout/SnapshotShell";
import { SnapshotReviews } from "../SnapshotReviews";
import { SnapshotSidebar } from "../SnapshotSidebar";

const meta: Meta<typeof SnapshotSidebar> = {
  title: "Web/SnapshotSidebar",
  component: SnapshotSidebar,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="relative h-dvh">
        <SnapshotShell actions={null} sidebar={<Story />}>
          snapshot
        </SnapshotShell>
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof SnapshotSidebar>;

export const Open: Story = {
  args: {
    collapsed: false,
    children: (
      <div className="p-3">
        <SnapshotReviews
          diffId="019edfc7-e040-7492-86b2-ccfdc00cf6e1"
          requiredReviewerCount={1}
          reviews={[]}
        />
      </div>
    ),
  },
};
