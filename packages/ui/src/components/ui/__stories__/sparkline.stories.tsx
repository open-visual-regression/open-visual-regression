import type { Meta, StoryObj } from "@storybook/react-vite";

import { Sparkline } from "../sparkline";

const meta: Meta<typeof Sparkline> = {
  title: "UI/Sparkline",
  component: Sparkline,
  tags: ["autodocs"],
  args: { label: "recent capture times" },
};

export default meta;
type Story = StoryObj<typeof Sparkline>;

export const Steady: Story = {
  args: { values: [510, 498, 523, 505, 517, 501, 512, 508, 520, 506] },
};

export const Slowdown: Story = {
  args: { values: [510, 498, 523, 505, 517, 501, 1180, 1204, 1166, 1192] },
};

export const Spike: Story = {
  args: { values: [510, 498, 523, 505, 1960, 501, 512, 508, 520, 506] },
};
