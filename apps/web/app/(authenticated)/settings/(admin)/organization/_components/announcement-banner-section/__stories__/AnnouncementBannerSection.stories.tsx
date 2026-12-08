import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";

import { DEFAULT_ANNOUNCEMENT_BANNER } from "@ovr/api/contracts/settings";

import { AnnouncementBannerSection } from "../AnnouncementBannerSection";

const meta: Meta<typeof AnnouncementBannerSection> = {
  title: "Web/AnnouncementBannerSection",
  component: AnnouncementBannerSection,
  tags: ["autodocs"],
  parameters: {
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof AnnouncementBannerSection>;

export const Default: Story = {
  args: {
    banner: {
      enabled: true,
      message:
        "Scheduled maintenance on Saturday from 18:00 UTC. Questions go to [#ops](https://example.slack.com/archives/C0123).",
    },
  },
};

export const Empty: Story = {
  args: { banner: DEFAULT_ANNOUNCEMENT_BANNER },
};

export const MissingMessageError: Story = {
  args: { banner: { enabled: true, message: "" } },
  parameters: { ovr: { viewports: ["desktop"] } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /save changes/i }));
    await canvas.findByText(/you must enter a message to show the banner/i);
  },
};
