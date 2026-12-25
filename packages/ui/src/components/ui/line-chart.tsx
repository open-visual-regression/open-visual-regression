"use client";

import {
  CartesianGrid,
  Line,
  LineChart as RechartsLineChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";

import { AXIS_TICK, CHART_COLORS, ChartTooltip } from "./chart";
import { type SegmentColor, SegmentLegend } from "./segmented-progress";
import { Typography } from "./typography";

type LineSeries = {
  key: string;
  label: string;
  color: SegmentColor;
};

type LinePoint = {
  tick: string;
  title: string;
  values: Partial<Record<string, number>>;
};

type LineChartProps = {
  label: string;
  series: LineSeries[];
  points: LinePoint[];
  ticks: number[];
  formatValue: (value: number) => string;
};

const getValues = (points: LinePoint[]) =>
  points.flatMap(({ values }) => Object.values(values)).filter((value) => value !== undefined);

const getVisibleTicks = (ticks: number[], values: number[]) => {
  if (values.length === 0) {
    return ticks;
  }

  const below = ticks.filter((tick) => tick <= Math.min(...values)).slice(-1);
  const above = ticks.filter((tick) => tick >= Math.max(...values)).slice(0, 1);
  const between = ticks.filter((tick) => tick > Math.min(...values) && tick < Math.max(...values));

  return [...new Set([...below, ...between, ...above])];
};

const getSegments = (series: LineSeries[], point: LinePoint) =>
  series.flatMap(({ key, ...segment }) => {
    const value = point.values[key];

    return value === undefined ? [] : [{ ...segment, count: value }];
  });

type LineTooltipProps = Pick<TooltipContentProps, "active" | "label"> &
  Pick<LineChartProps, "series" | "points" | "formatValue">;

const LineTooltip = ({ active, label, series, points, formatValue }: LineTooltipProps) => {
  const point = points[Number(label)];

  if (!active || !point) {
    return null;
  }

  const segments = getSegments(series, point);

  return (
    <ChartTooltip title={point.title}>
      {segments.length > 0 ? (
        <SegmentLegend segments={segments} formatCount={formatValue} />
      ) : (
        <Typography variant="body-sm">no data</Typography>
      )}
    </ChartTooltip>
  );
};

const LineChart = ({ label, series, points, ticks, formatValue }: LineChartProps) => {
  const values = getValues(points);
  const visibleTicks = getVisibleTicks(ticks, values);
  const hasSinglePoint = points.filter((point) => getValues([point]).length > 0).length === 1;

  return (
    <div className="h-44">
      <ResponsiveContainer>
        <RechartsLineChart
          aria-label={label}
          data={points}
          margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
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
            scale="log"
            domain={[Math.min(...visibleTicks, ...values), Math.max(...visibleTicks, ...values)]}
            ticks={visibleTicks}
            tickFormatter={formatValue}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip
            cursor={{ stroke: "var(--ovr-border-default)" }}
            isAnimationActive={false}
            filterNull={false}
            content={({ active, label: index }) => (
              <LineTooltip
                active={active}
                label={index}
                series={series}
                points={points}
                formatValue={formatValue}
              />
            )}
          />
          {series.map(({ key, label: name, color }) => (
            <Line
              key={key}
              name={name}
              dataKey={(point: LinePoint) => point.values[key]}
              stroke={CHART_COLORS[color]}
              strokeWidth={2}
              dot={hasSinglePoint ? { r: 4, fill: CHART_COLORS[color], strokeWidth: 0 } : false}
              activeDot={{ r: 4, stroke: "var(--ovr-bg-elevated)", strokeWidth: 2 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </RechartsLineChart>
      </ResponsiveContainer>
    </div>
  );
};

export { LineChart };
export type { LineChartProps, LinePoint, LineSeries };
