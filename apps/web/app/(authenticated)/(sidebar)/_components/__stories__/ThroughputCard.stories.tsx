import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { type GetThroughputOutputSchema } from "@ovr/api/contracts/builds";

import { ThroughputCard } from "../ThroughputCard";

type ThroughputCounts = GetThroughputOutputSchema["buckets"][number]["counts"];

const FIRST_BUCKET_MS = Date.UTC(2026, 0, 5);
const HOUR_MS = 60 * 60 * 1000;

const createBuckets = (getCounts: (index: number) => ThroughputCounts) =>
  Array.from({ length: 3 * 24 }, (_, index) => ({
    startsAt: new Date(FIRST_BUCKET_MS + index * HOUR_MS).toISOString(),
    endsAt: new Date(FIRST_BUCKET_MS + (index + 1) * HOUR_MS).toISOString(),
    counts: getCounts(index),
  }));

const DAILY_LOAD = [0, 0, 0, 0, 0, 0, 1, 2, 4, 6, 7, 5, 4, 6, 8, 7, 5, 3, 1, 0, 1, 0, 0, 0];

const getWeekdayCounts = (index: number): ThroughputCounts => {
  const load = DAILY_LOAD[index % 24]!;

  if (load === 0 || index >= 60) {
    return [];
  }

  return [
    { status: "unchanged", count: load * 12 },
    { status: "auto_approved", count: load },
    { status: "needs_review", count: load * 2 },
    { status: "error", count: load },
  ];
};

const meta: Meta<typeof ThroughputCard> = {
  title: "Web/ThroughputCard",
  component: ThroughputCard,
  tags: ["autodocs"],
  args: { title: "builds published" },
  parameters: {
    ovr: {
      viewports: ["desktop", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof ThroughputCard>;

export const Default: Story = {
  args: { buckets: createBuckets(getWeekdayCounts) },
};

export const NoActivity: Story = {
  args: { buckets: createBuckets(() => []) },
};
