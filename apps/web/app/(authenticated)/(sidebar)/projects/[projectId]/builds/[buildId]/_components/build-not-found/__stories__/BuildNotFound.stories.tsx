import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { BuildNotFound } from "../BuildNotFound";

const meta: Meta<typeof BuildNotFound> = {
  title: "Web/Builds/BuildNotFound",
  component: BuildNotFound,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { segments: [["projectId", "00000000-0000-7000-8000-000000000000"]] },
    },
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
