import {
  type GetThroughputOutputSchema,
  type SnapshotThroughputStatus,
} from "@ovr/api/contracts/snapshots";
import { type StackedBarSeries } from "@ovr/ui/components/stacked-bar-chart";

import { StackedBarChartCard } from "./StackedBarChartCard";

type ThroughputBucket = GetThroughputOutputSchema["buckets"][number];

const STATUS_SERIES: (StackedBarSeries & { key: SnapshotThroughputStatus })[] = [
  { key: "unchanged", label: "unchanged", color: "blue" },
  { key: "auto_approved", label: "auto approved", color: "green" },
  { key: "needs_review", label: "needs review", color: "amber" },
  { key: "error", label: "error", color: "red" },
  { key: "processing", label: "processing", color: "purple" },
  { key: "queued", label: "queued", color: "gray" },
  { key: "canceled", label: "canceled", color: "gray" },
];

const weekdayFormatter = new Intl.DateTimeFormat("en-US", { weekday: "short" });

const bucketStartFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const bucketEndFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

const HOUR_MS = 60 * 60 * 1000;

const getPoint = ({ startsAt, endsAt, counts }: ThroughputBucket) => {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const isFirstOfDay = start.getHours() * HOUR_MS < end.getTime() - start.getTime();

  return {
    tick: isFirstOfDay ? weekdayFormatter.format(start) : "",
    title: `${bucketStartFormatter.format(start)} – ${bucketEndFormatter.format(end)}`,
    counts: Object.fromEntries(counts.map(({ status, count }) => [status, count])),
  };
};

type ThroughputCardProps = {
  title: string;
  buckets: ThroughputBucket[];
};

export const ThroughputCard = ({ title, buckets }: ThroughputCardProps) => (
  <StackedBarChartCard
    title={title}
    series={STATUS_SERIES}
    points={buckets.map(getPoint)}
    syncId="throughput"
  />
);
