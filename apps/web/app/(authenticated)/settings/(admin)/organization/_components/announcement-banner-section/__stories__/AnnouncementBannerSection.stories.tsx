import type { Meta, StoryObj } from "@storybook/nextjs-vite";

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
