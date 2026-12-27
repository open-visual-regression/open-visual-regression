import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";

import { OverviewButtonLinksList } from "../OverviewButtonLinksList";

const meta: Meta<typeof OverviewButtonLinksList> = {
  title: "Web/OverviewButtonLinksList",
  component: OverviewButtonLinksList,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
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
      <main className="px-5 py-3 md:px-6 md:py-4 lg:px-10 lg:py-6">
        <Story />
      </main>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof OverviewButtonLinksList>;

export const Default: Story = {};

export const MenuOpen: Story = {
  globals: { viewport: { value: "mobile1" } },
  parameters: {
    ovr: {
      viewports: ["mobile"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "more overview links" }));

    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole("menuitem", { name: "projects" });
  },
};
