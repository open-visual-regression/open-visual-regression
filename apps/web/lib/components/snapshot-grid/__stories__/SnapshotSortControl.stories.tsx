import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";

import { SnapshotSortControl } from "../SnapshotSortControl";

const meta: Meta<typeof SnapshotSortControl> = {
  title: "Web/SnapshotSortControl",
  component: SnapshotSortControl,
  tags: ["autodocs"],
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: "/projects/mock-project/builds/mock-build" },
    },
    ovr: {
      viewports: ["desktop", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof SnapshotSortControl>;

export const Default: Story = {};

export const SlowestFirst: Story = {
  args: { sort: "duration", sortDirection: "desc" },
};

export const SortOptionsOpen: Story = {
  args: { sort: "name" },
  parameters: {
    ovr: {
      viewports: ["desktop"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("combobox", { name: "sort by alphabetical" }));

    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole("option", { name: "duration" });
  },
};

export const MobileMenuOpen: Story = {
  args: { sort: "duration", sortDirection: "desc" },
  globals: { viewport: { value: "mobile1" } },
  parameters: {
    ovr: {
      viewports: ["mobile"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "sort by duration, descending" }));

    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole("menuitemradio", { name: "ascending" });
  },
};
