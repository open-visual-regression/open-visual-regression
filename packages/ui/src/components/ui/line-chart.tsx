"use client";

import { useImperativeHandle, useRef, useState } from "react";
import {
  CartesianGrid,
  DefaultZIndexes,
  Line,
  LineChart as RechartsLineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  useActiveTooltipLabel,
  useIsTooltipActive,
  usePlotArea,
  XAxis,
  YAxis,
  ZIndexLayer,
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
  action?: React.ReactNode;
};

type LineChartProps = {
  label: string;
  series: LineSeries[];
  points: LinePoint[];
  ticks: number[];
  formatValue: (value: number) => string;
  currentIndex?: number;
  onPointOpen?: (index: number, event: React.MouseEvent | React.KeyboardEvent) => void;
};

const getValues = (points: LinePoint[]) =>
  points.flatMap(({ values }) => Object.values(values)).filter((value) => value !== undefined);

const hasSingleValue = (points: LinePoint[], key: string) =>
  points.filter(({ values }) => values[key] !== undefined).length === 1;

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
  Pick<LineChartProps, "series" | "points" | "formatValue"> & { isTouch: boolean };

const LineTooltip = ({ active, label, series, points, formatValue, isTouch }: LineTooltipProps) => {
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
      {isTouch && point.action ? (
        <div className="pointer-events-auto contents">{point.action}</div>
      ) : null}
    </ChartTooltip>
  );
};

type ActivePointHandle = {
  index: number | null;
};

type ActivePointProps = {
  ref: React.Ref<ActivePointHandle>;
  onClick: (index: number, event: React.MouseEvent) => void;
};

const ActivePoint = ({ ref, onClick }: ActivePointProps) => {
  const label = useActiveTooltipLabel();
  const isActive = useIsTooltipActive();
  const plotArea = usePlotArea();
  const index = isActive && label !== undefined ? Number(label) : null;

  useImperativeHandle(ref, () => ({ index }), [index]);

  const handleClick = (event: React.MouseEvent) => {
    if (index !== null) {
      onClick(index, event);
    }
  };

  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      <rect {...plotArea} fill="transparent" className="cursor-pointer" onClick={handleClick} />
    </ZIndexLayer>
  );
};

const LineChart = ({
  label,
  series,
  points,
  ticks,
  formatValue,
  currentIndex,
  onPointOpen,
}: LineChartProps) => {
  const activePointRef = useRef<ActivePointHandle>(null);
  const [isTouch, setIsTouch] = useState(false);
  const values = getValues(points);
  const visibleTicks = getVisibleTicks(ticks, values);
  const [mainSeries] = series;
  const currentValue =
    mainSeries && currentIndex !== undefined
      ? points[currentIndex]?.values[mainSeries.key]
      : undefined;

  const handlePointer = (event: React.PointerEvent) => {
    setIsTouch(event.pointerType !== "mouse");
  };

  const handleClick = (index: number, event: React.MouseEvent) => {
    if (!isTouch) {
      onPointOpen?.(index, event);
    }
  };

  const handleKeyDownCapture = (event: React.KeyboardEvent) => {
    const isChartFocused = event.target instanceof SVGElement;
    const activeIndex = activePointRef.current?.index ?? null;

    if (!onPointOpen || !isChartFocused || event.key !== "Enter" || activeIndex === null) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    onPointOpen(activeIndex, event);
  };

  return (
    <div
      role="presentation"
      className="h-44"
      onKeyDownCapture={handleKeyDownCapture}
      onPointerEnter={handlePointer}
      onPointerDown={handlePointer}
    >
      <ResponsiveContainer>
        <RechartsLineChart
          aria-label={label}
          data={points}
          margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
        >
          {onPointOpen ? <ActivePoint ref={activePointRef} onClick={handleClick} /> : null}
          <CartesianGrid vertical={false} stroke="var(--ovr-border-subtle)" />
          <XAxis
            ticks={points.flatMap(({ tick }, index) => (tick ? [index] : []))}
            interval="preserveStartEnd"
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
                isTouch={isTouch}
              />
            )}
          />
          {[...series].reverse().map(({ key, label: name, color }) => (
            <Line
              key={key}
              name={name}
              dataKey={(point: LinePoint) => point.values[key]}
              stroke={CHART_COLORS[color]}
              strokeWidth={2}
              dot={
                hasSingleValue(points, key)
                  ? { r: 4, fill: CHART_COLORS[color], strokeWidth: 0 }
                  : false
              }
              activeDot={{ r: 4, stroke: "var(--ovr-bg-elevated)", strokeWidth: 2 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
          {mainSeries && currentValue !== undefined ? (
            <ReferenceDot
              x={currentIndex}
              y={currentValue}
              r={4}
              fill={CHART_COLORS[mainSeries.color]}
              stroke="none"
            />
          ) : null}
        </RechartsLineChart>
      </ResponsiveContainer>
    </div>
  );
};

export { LineChart };
export type { LineChartProps, LinePoint, LineSeries };
