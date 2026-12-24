import { useId } from "react";

import { CardContent } from "@ovr/ui/components/card";
import { SegmentLegend } from "@ovr/ui/components/segmented-progress";
import { Skeleton } from "@ovr/ui/components/skeleton";
import {
  StackedBarChart,
  type StackedBarPoint,
  type StackedBarSeries,
} from "@ovr/ui/components/stacked-bar-chart";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { CardSurface } from "@/lib/components/card-link/CardSurface";

type StackedBarChartCardProps = {
  title: string;
  series: StackedBarSeries[];
  points: StackedBarPoint[];
  syncId?: string;
};

export const StackedBarChartCard = ({
  title,
  series,
  points,
  syncId,
}: StackedBarChartCardProps) => {
  const titleId = useId();
  const segments = series
    .map(({ key, ...segment }) => ({
      ...segment,
      count: points.reduce((sum, { counts }) => sum + (counts[key] ?? 0), 0),
    }))
    .filter(({ count }) => count > 0);
  const total = segments.reduce((sum, { count }) => sum + count, 0);

  return (
    <CardSurface as="section" aria-labelledby={titleId}>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Typography id={titleId} as="h2">
            {title}
          </Typography>
          <Typography variant="h1">{total.toLocaleString("en-US")}</Typography>
        </div>
        <StackedBarChart label={title} series={series} points={points} syncId={syncId} />
        <div className="min-h-4">
          <SegmentLegend segments={segments} />
        </div>
      </CardContent>
    </CardSurface>
  );
};

export const StackedBarChartCardSkeleton = () => (
  <CardSurface aria-hidden>
    <CardContent className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <TypographySkeleton className="w-32" />
        <TypographySkeleton variant="h1" className="w-20" />
      </div>
      <Skeleton className="h-44" />
      <div className="min-h-4">
        <TypographySkeleton className="w-48 text-badge" />
      </div>
    </CardContent>
  </CardSurface>
);
