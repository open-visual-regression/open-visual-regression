"use client";

import { useQuery } from "@tanstack/react-query";
import { useId } from "react";

import {
  type CaptureDurationPercentiles,
  type GetCaptureDurationsOutputSchema,
} from "@ovr/api/contracts/snapshots";
import { CardContent } from "@ovr/ui/components/card";
import { LineChart, type LineSeries } from "@ovr/ui/components/line-chart";
import { SegmentLegend } from "@ovr/ui/components/segmented-progress";
import { Typography } from "@ovr/ui/components/typography";

import { CardSurface } from "@/lib/components/card-link/CardSurface";
import { orpc } from "@/lib/orpc/client";
import { formatDuration } from "@/lib/utils/date";

import { StackedBarChartCardSkeleton } from "./StackedBarChartCard";

const PERCENTILE_SERIES: (LineSeries & { key: keyof CaptureDurationPercentiles })[] = [
  { key: "p50", label: "p50", color: "primary" },
  { key: "p90", label: "p90", color: "secondary" },
  { key: "p99", label: "p99", color: "tertiary" },
];

const DURATION_TICKS_MS = [250, 500, 1000, 2000, 4000, 8000, 16_000, 32_000];

const tickFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const titleFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const getPoint = (
  { startsAt, percentiles }: GetCaptureDurationsOutputSchema["days"][number],
  index: number,
) => {
  const start = new Date(startsAt);

  return {
    tick: index % 7 === 2 ? tickFormatter.format(start) : "",
    title: titleFormatter.format(start),
    values: percentiles ?? {},
  };
};

const getSegments = (overall: CaptureDurationPercentiles) =>
  PERCENTILE_SERIES.map(({ key, ...segment }) => ({ ...segment, count: overall[key] }));

export const CaptureDurationCard = () => {
  const titleId = useId();
  const { data, isError } = useQuery(orpc.snapshots.getCaptureDurations.queryOptions());

  if (isError) {
    return null;
  }

  if (!data) {
    return <StackedBarChartCardSkeleton />;
  }

  const { overall, days } = data;

  return (
    <CardSurface as="section" aria-labelledby={titleId}>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Typography id={titleId} as="h2">
            median capture time
          </Typography>
          <Typography variant="h1">{overall ? formatDuration(overall.p50) : "no data"}</Typography>
        </div>
        <LineChart
          label="capture time"
          series={PERCENTILE_SERIES}
          points={days.map(getPoint)}
          ticks={DURATION_TICKS_MS}
          formatValue={formatDuration}
        />
        <div className="min-h-4">
          {overall ? (
            <SegmentLegend segments={getSegments(overall)} formatCount={formatDuration} />
          ) : null}
        </div>
      </CardContent>
    </CardSurface>
  );
};
