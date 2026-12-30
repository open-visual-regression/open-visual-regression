"use client";

import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";

type SparklineProps = {
  label: string;
  values: number[];
};

const Sparkline = ({ label, values }: SparklineProps) => (
  <div role="img" aria-label={label} className="pointer-events-none h-8 w-24">
    <ResponsiveContainer>
      <LineChart
        accessibilityLayer={false}
        data={values.map((value) => ({ value }))}
        margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
      >
        <YAxis hide domain={[0, (max: number) => max * 1.5]} />
        <Line
          dataKey="value"
          stroke="var(--ovr-fg-tertiary)"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  </div>
);

export { Sparkline };
export type { SparklineProps };
