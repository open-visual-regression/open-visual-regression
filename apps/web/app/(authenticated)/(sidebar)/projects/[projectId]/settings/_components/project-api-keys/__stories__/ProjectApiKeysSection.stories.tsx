import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { mocks } from "@ovr/mocks";

import { ProjectApiKeysSection } from "../ProjectApiKeysSection";

const meta: Meta<typeof ProjectApiKeysSection> = {
  title: "Web/ProjectApiKeysSection",
  component: ProjectApiKeysSection,
  tags: ["autodocs"],
  parameters: {
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof ProjectApiKeysSection>;

export const Empty: Story = {
  args: {
    apiKeys: [],
  },
};

export const WithApiKeys: Story = {
  args: {
    apiKeys: [
      mocks.apiKey.generateApiKey({
        name: "ci",
        ownerName: "Jamie Rivera",
        createdAt: new Date("2026-05-01T09:00:00.000Z"),
        lastRequest: new Date("2026-08-01T14:30:00.000Z"),
      }),
      mocks.apiKey.generateApiKey({
        name: "local dev",
        ownerName: "Sam Okafor",
        createdAt: new Date("2026-06-15T16:45:00.000Z"),
        lastRequest: null,
      }),
    ],
  },
};
