import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { mocks } from "@ovr/mocks";

import { ApiKeysSection } from "../ApiKeysSection";

const meta: Meta<typeof ApiKeysSection> = {
  title: "Web/ApiKeysSection",
  component: ApiKeysSection,
  tags: ["autodocs"],
  args: {
    scope: { kind: "project", projectId: "00000000-0000-7000-8000-000000000000" },
  },
  parameters: {
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof ApiKeysSection>;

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

export const OrganizationEmpty: Story = {
  args: {
    scope: { kind: "organization" },
    apiKeys: [],
  },
};

export const OrganizationWithApiKeys: Story = {
  args: {
    scope: { kind: "organization" },
    apiKeys: [
      mocks.apiKey.generateApiKey({
        name: "buildkite",
        ownerName: "Jamie Rivera",
        createdAt: new Date("2026-05-01T09:00:00.000Z"),
        lastRequest: new Date("2026-08-01T14:30:00.000Z"),
      }),
    ],
  },
};
