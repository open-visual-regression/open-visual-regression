import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";

import { SnapshotFilters } from "../SnapshotFilters";

const STATUS_OPTIONS = [
  { value: "unchanged", label: "unchanged" },
  { value: "auto_approved", label: "auto approved" },
  { value: "needs_review", label: "needs review" },
  { value: "error", label: "error" },
] as const;

const BROWSER_OPTIONS = [
  { value: "chromium", label: "chromium" },
  { value: "firefox", label: "firefox" },
];

const VIEWPORT_OPTIONS = [
  { value: "desktop", label: "desktop" },
  { value: "mobile", label: "mobile" },
];

const FLAG_OPTIONS = [
  { value: "flaky", label: "flaky" },
  { value: "warning", label: "warning" },
] as const;

const meta: Meta<typeof SnapshotFilters> = {
  title: "Web/SnapshotFilters",
  component: SnapshotFilters,
  tags: ["autodocs"],
  args: {
    statusOptions: [...STATUS_OPTIONS],
    browserOptions: BROWSER_OPTIONS,
    viewportOptions: VIEWPORT_OPTIONS,
    flagOptions: [...FLAG_OPTIONS],
  },
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: "/projects/mock-project/builds/mock-build" },
    },
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof SnapshotFilters>;

export const Default: Story = {
  args: {
    statuses: [],
    browsers: [],
    viewports: [],
    flags: [],
  },
};

export const WithActiveFilters: Story = {
  args: {
    statuses: ["needs_review", "error"],
    browsers: ["chromium"],
    viewports: ["desktop"],
    flags: ["flaky"],
  },
};

const PROJECT_ARGS = {
  browsers: [],
  viewports: [],
  flags: ["flaky"],
  projectIds: ["project-1"],
  projectOptions: [
    { value: "project-1", label: "Storefront" },
    { value: "project-2", label: "Marketing Site" },
  ],
} satisfies Story["args"];

export const WithProject: Story = {
  args: PROJECT_ARGS,
  parameters: {
    ovr: {
      viewports: ["desktop"],
    },
  },
};

export const WithProjectMenuOpen: Story = {
  args: PROJECT_ARGS,
  globals: { viewport: { value: "mobile1" } },
  parameters: {
    ovr: {
      viewports: ["tablet", "mobile"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /filters/i }));

    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole("menuitem", { name: /^project$/i });
  },
};

export const StatusPopoverOpen: Story = {
  args: {
    statuses: [],
    browsers: [],
    viewports: [],
    flags: [],
  },
  parameters: {
    ovr: {
      viewports: ["desktop"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^status any$/i }));
  },
};

export const BrowserPopoverOpen: Story = {
  args: {
    statuses: [],
    browsers: [],
    viewports: [],
    flags: [],
  },
  parameters: {
    ovr: {
      viewports: ["desktop"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^browser any$/i }));
  },
};

export const ViewportPopoverOpen: Story = {
  args: {
    statuses: [],
    browsers: [],
    viewports: [],
    flags: [],
  },
  parameters: {
    ovr: {
      viewports: ["desktop"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^viewport any$/i }));
  },
};

export const FlagsPopoverOpen: Story = {
  args: {
    statuses: [],
    browsers: [],
    viewports: [],
    flags: [],
  },
  parameters: {
    ovr: {
      viewports: ["desktop"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^flags any$/i }));
  },
};

export const MobileMenuOpen: Story = {
  args: {
    statuses: ["needs_review"],
    browsers: [],
    viewports: [],
    flags: [],
  },
  globals: { viewport: { value: "mobile1" } },
  parameters: {
    ovr: {
      viewports: ["mobile"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /filters/i }));
  },
};

export const MobileFacetDialogOpen: Story = {
  args: {
    statuses: ["needs_review"],
    browsers: [],
    viewports: [],
    flags: [],
  },
  globals: { viewport: { value: "mobile1" } },
  parameters: {
    ovr: {
      viewports: ["mobile"],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /filters/i }));

    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole("menuitem", { name: /^status$/i }));
    await body.findByRole("checkbox", { name: "needs review" });
  },
};
