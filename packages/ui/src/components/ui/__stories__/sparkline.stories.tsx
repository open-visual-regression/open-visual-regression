import type { Meta, StoryObj } from "@storybook/react-vite";

import type { SparklineProps } from "../sparkline";
import { Sparkline } from "../sparkline";

const meta: Meta<typeof Sparkline> = {
  title: "UI/Sparkline",
  component: Sparkline,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Sparkline>;

const SPARKLINES: SparklineProps[] = [
  { label: "steady", values: [510, 498, 523, 505, 517, 501, 512, 508, 520, 506] },
  { label: "slowdown", values: [510, 498, 523, 505, 517, 501, 1180, 1204, 1166, 1192] },
  { label: "spike", values: [510, 498, 523, 505, 1960, 501, 512, 508, 520, 506] },
];

export const KitchenSink: Story = {
  render: () => (
    <div className="space-y-6 p-4">
      {SPARKLINES.map(({ label, values }) => (
        <div key={label} className="space-y-1">
          <p className="font-mono text-label text-muted-foreground">{label}</p>
          <Sparkline label={label} values={values} />
        </div>
      ))}
    </div>
  ),
};
