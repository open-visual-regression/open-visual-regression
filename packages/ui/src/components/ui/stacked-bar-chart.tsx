"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";

import { AXIS_TICK, CHART_COLORS, ChartTooltip } from "./chart";
import { type SegmentColor, SegmentLegend } from "./segmented-progress";
import { Typography } from "./typography";

type StackedBarSeries = {
  key: string;
  label: string;
  color: SegmentColor;
};

type StackedBarPoint = {
  tick: string;
  title: string;
  counts: Partial<Record<string, number>>;
};

type StackedBarChartProps = {
  label: string;
  series: StackedBarSeries[];
  points: StackedBarPoint[];
  syncId?: string;
};

const compactFormatter = new Intl.NumberFormat("en-US", { notation: "compact" });

const getSegments = (series: StackedBarSeries[], point: StackedBarPoint) =>
  series
    .map(({ key, ...segment }) => ({ ...segment, count: point.counts[key] ?? 0 }))
    .filter(({ count }) => count > 0);

type StackedBarTooltipProps = Pick<TooltipContentProps, "active" | "label"> &
  Pick<StackedBarChartProps, "series" | "points">;

const StackedBarTooltip = ({ active, label, series, points }: StackedBarTooltipProps) => {
  const point = points[Number(label)];

  if (!active || !point) {
    return null;
  }

  const segments = getSegments(series, point);
  const total = segments.reduce((sum, { count }) => sum + count, 0);

  return (
    <ChartTooltip title={point.title}>
      <Typography>{total.toLocaleString("en-US")}</Typography>
      <SegmentLegend segments={segments} />
    </ChartTooltip>
  );
};

const StackedBarChart = ({ label, series, points, syncId }: StackedBarChartProps) => (
  <div className="h-44">
    <ResponsiveContainer>
      <BarChart
        aria-label={label}
        data={points}
        syncId={syncId}
        barCategoryGap="10%"
        margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} stroke="var(--ovr-border-subtle)" />
        <XAxis
          interval={0}
          tickFormatter={(index: number) => points[index]?.tick ?? ""}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          height={20}
        />
        <YAxis
          allowDecimals={false}
          tickFormatter={(value: number) => compactFormatter.format(value)}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          tickCount={4}
          width={36}
        />
        <Tooltip
          cursor={{ fill: "var(--ovr-bg-active)", stroke: "none" }}
          isAnimationActive={false}
          content={({ active, label: index }) => (
            <StackedBarTooltip active={active} label={index} series={series} points={points} />
          )}
        />
        {series.map(({ key, label: name, color }) => (
          <Bar
            key={key}
            name={name}
            dataKey={(point: StackedBarPoint) => point.counts[key] ?? 0}
            stackId="total"
            fill={CHART_COLORS[color]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export { StackedBarChart };
export type { StackedBarChartProps, StackedBarPoint, StackedBarSeries };
