import type { SegmentColor } from "./segmented-progress";
import { Typography } from "./typography";

const CHART_COLORS: Record<SegmentColor, string> = {
  green: "var(--ovr-color-green)",
  amber: "var(--ovr-color-amber)",
  red: "var(--ovr-color-red)",
  blue: "var(--ovr-color-blue)",
  gray: "var(--ovr-color-gray)",
  purple: "var(--ovr-color-purple)",
  primary: "var(--ovr-fg-primary)",
  secondary: "var(--ovr-fg-secondary)",
  tertiary: "var(--ovr-fg-tertiary)",
};

const AXIS_TICK = { fill: "var(--ovr-fg-tertiary)", fontSize: "var(--text-label)" };

type ChartTooltipProps = {
  title: string;
  children: React.ReactNode;
};

const ChartTooltip = ({ title, children }: ChartTooltipProps) => (
  <div className="flex max-w-64 flex-col gap-1 rounded-card bg-ovr-raised px-2.5 py-1.5 shadow-ovr-popover">
    <Typography variant="caption" className="whitespace-nowrap">
      {title}
    </Typography>
    {children}
  </div>
);

export { AXIS_TICK, CHART_COLORS, ChartTooltip };
