import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { BuildNotFound } from "../BuildNotFound";

const meta: Meta<typeof BuildNotFound> = {
  title: "Web/Builds/BuildNotFound",
  component: BuildNotFound,
  parameters: {
    ovr: {
      viewports: ["desktop", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof BuildNotFound>;

export const Build: Story = {
  args: { resource: "build" },
};

export const Snapshot: Story = {
  args: { resource: "snapshot" },
};
