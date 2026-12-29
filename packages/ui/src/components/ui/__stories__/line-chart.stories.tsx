import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

import type { LinePoint, LineSeries } from "../line-chart";
import { LineChart } from "../line-chart";

const SERIES: LineSeries[] = [
  { key: "p50", label: "p50", color: "blue" },
  { key: "p90", label: "p90", color: "amber" },
  { key: "p99", label: "p99", color: "red" },
];

const POINTS: LinePoint[] = [
  { tick: "Mon", title: "Monday", values: { p50: 540, p90: 910, p99: 2900 } },
  { tick: "Tue", title: "Tuesday", values: { p50: 560, p90: 930, p99: 3100 } },
  { tick: "Wed", title: "Wednesday", values: { p50: 550, p90: 880, p99: 2700 } },
  { tick: "Thu", title: "Thursday", values: { p50: 620, p90: 1240, p99: 7400 } },
  { tick: "Fri", title: "Friday", values: { p50: 610, p90: 1190, p99: 6900 } },
];

const meta: Meta<typeof LineChart> = {
  title: "UI/LineChart",
  component: LineChart,
  tags: ["autodocs"],
  args: {
    label: "duration per day",
    series: SERIES,
    points: POINTS,
    ticks: [250, 500, 1000, 2000, 4000, 8000, 16_000, 32_000],
    formatValue: (value) => `${value / 1000}s`,
  },
};

export default meta;
type Story = StoryObj<typeof LineChart>;

export const Default: Story = {};

export const Gap: Story = {
  args: { points: POINTS.map((point, index) => (index === 2 ? { ...point, values: {} } : point)) },
};

export const SinglePoint: Story = {
  args: { points: POINTS.map((point, index) => (index === 4 ? point : { ...point, values: {} })) },
};

export const OutsideTicks: Story = {
  args: {
    points: POINTS.map((point) => ({ ...point, values: { p50: 90, p90: 1200, p99: 48_000 } })),
  },
};

export const NoData: Story = {
  args: { points: POINTS.map((point) => ({ ...point, values: {} })) },
};

export const CurrentPoint: Story = {
  args: { currentIndex: 3, onPointOpen: fn() },
};
