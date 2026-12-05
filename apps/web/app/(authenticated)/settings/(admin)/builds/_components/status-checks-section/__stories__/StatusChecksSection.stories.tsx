import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { DEFAULT_STATUS_CHECK_SETTINGS } from "@ovr/api/contracts/settings";

import { StatusChecksSection } from "../StatusChecksSection";

const meta: Meta<typeof StatusChecksSection> = {
  title: "Web/StatusChecksSection",
  component: StatusChecksSection,
  tags: ["autodocs"],
  parameters: {
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof StatusChecksSection>;

export const Default: Story = {
  args: { settings: DEFAULT_STATUS_CHECK_SETTINGS },
};

export const Combined: Story = {
  args: { settings: { combined: true, context: "Visual review" } },
};
