import type { Meta, StoryObj } from "@storybook/react-vite";

import type { BarStripItemProps } from "../bar-strip";
import { BarStrip, BarStripItem, BarStripLabels } from "../bar-strip";
import { Typography } from "../typography";

const BUILDS = Array.from({ length: 50 }, (_, index): BarStripItemProps => {
  const marked = index % 3 === 0;
  const day = `Dec ${Math.floor(index / 5) + 1}`;

  if (index % 11 === 4) {
    return {
      title: `Build ${index + 1}`,
      label: "needs review",
      description: `${day} · feature/cards`,
      color: "amber",
    };
  }

  return {
    title: `Build ${index + 1}`,
    label: index % 7 === 6 ? "approved" : "unchanged",
    description: `${day} · ${marked ? "main" : "feature/cards"}`,
    color: index % 7 === 6 ? "green" : "blue",
    marked,
  };
});

const meta: Meta<typeof BarStrip> = {
  title: "UI/BarStrip",
  component: BarStrip,
  tags: ["autodocs"],
  args: {
    "aria-label": "recent builds",
    slots: 50,
  },
  decorators: [
    (Story) => (
      <div className="max-w-120 px-4 pt-24 pb-4">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof BarStrip>;

const renderItems = (builds: BarStripItemProps[], currentIndex?: number) =>
  builds.map((build, index) => (
    <BarStripItem
      key={build.title}
      href={`#${index + 1}`}
      current={index === currentIndex}
      tabStop={index === (currentIndex ?? builds.length - 1)}
      action={<a href={`#${index + 1}`}>view build</a>}
      {...build}
    />
  ));

export const Default: Story = {
  args: { children: renderItems(BUILDS, 30) },
};

export const EmptySlots: Story = {
  args: { children: renderItems(BUILDS.slice(0, 24)) },
  render: (args) => (
    <div className="flex flex-col gap-1.5">
      <BarStrip {...args} />
      <BarStripLabels
        slots={50}
        count={24}
        start={<Typography variant="caption">Dec 1</Typography>}
        end={<Typography variant="caption">Dec 5</Typography>}
      />
    </div>
  ),
};

export const Focused: Story = {
  args: { children: renderItems(BUILDS, 30) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await canvas.findByRole("link", { name: /^Build 31,/ });
    await userEvent.keyboard("{ArrowLeft}");
  },
};
