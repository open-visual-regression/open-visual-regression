import type { Meta, StoryObj } from "@storybook/react-vite";
import { fireEvent, within } from "storybook/test";

import type { StackedBarPoint, StackedBarSeries } from "../stacked-bar-chart";
import { StackedBarChart } from "../stacked-bar-chart";

const meta: Meta<typeof StackedBarChart> = {
  title: "UI/StackedBarChart",
  component: StackedBarChart,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof StackedBarChart>;

const SERIES: StackedBarSeries[] = [
  { key: "passed", label: "passed", color: "blue" },
  { key: "approved", label: "approved", color: "green" },
  { key: "needs_review", label: "needs review", color: "amber" },
  { key: "error", label: "error", color: "red" },
];

const POINTS: StackedBarPoint[] = [
  { tick: "Mon", title: "Monday", counts: { passed: 840, approved: 120, needs_review: 60 } },
  { tick: "Tue", title: "Tuesday", counts: { passed: 1320, approved: 90, error: 45 } },
  { tick: "Wed", title: "Wednesday", counts: { passed: 610, needs_review: 210 } },
  { tick: "Thu", title: "Thursday", counts: {} },
  { tick: "Fri", title: "Friday", counts: { passed: 980, approved: 240, error: 30 } },
];

export const Default: Story = {
  args: { label: "snapshots per day", series: SERIES, points: POINTS },
};

export const NoData: Story = {
  args: {
    label: "snapshots per day",
    series: SERIES,
    points: POINTS.map((point) => ({ ...point, counts: {} })),
  },
};

export const TouchDrag: Story = {
  args: Default.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText("Wed");
    const chart = canvas.getByLabelText("snapshots per day");
    const { left, top, width, height } = chart.getBoundingClientRect();
    const touch = new Touch({
      identifier: 0,
      target: chart,
      clientX: left + width / 2,
      clientY: top + height / 2,
    });

    await fireEvent.touchStart(chart, { touches: [touch] });
    await fireEvent.touchMove(chart, { touches: [touch] });
    await fireEvent.touchEnd(chart);
  },
};
