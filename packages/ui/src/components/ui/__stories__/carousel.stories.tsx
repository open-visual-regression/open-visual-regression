import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "../carousel";
import { Typography } from "../typography";

const meta: Meta<typeof Carousel> = {
  title: "UI/Carousel",
  component: Carousel,
  tags: ["autodocs"],
  parameters: {
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Carousel>;

const SLIDES = Array.from({ length: 10 }, (_, index) => `slide ${index + 1}`);

const CarouselExample = () => (
  <Carousel opts={{ align: "start", slidesToScroll: "auto" }} aria-label="slides">
    <div className="flex items-center justify-between gap-3 pb-3">
      <Typography variant="h3">slides</Typography>
      <div className="flex items-center gap-1">
        <CarouselPrevious />
        <CarouselNext />
      </div>
    </div>
    <CarouselContent>
      {SLIDES.map((slide) => (
        <CarouselItem key={slide} className="basis-1/2 md:basis-1/3 lg:basis-1/4">
          <div className="flex h-32 items-center justify-center rounded-lg border border-ovr-border-subtle bg-ovr-elevated">
            <Typography variant="code">{slide}</Typography>
          </div>
        </CarouselItem>
      ))}
    </CarouselContent>
  </Carousel>
);

export const Default: Story = {
  render: () => (
    <div className="p-6">
      <CarouselExample />
    </div>
  ),
};

export const ScrolledToNextPage: Story = {
  render: () => (
    <div className="p-6">
      <CarouselExample />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const previous = canvas.getByRole("button", { name: "previous" });
    const next = canvas.getByRole("button", { name: "next" });

    await waitFor(() => expect(next).toBeEnabled());
    await expect(previous).toBeDisabled();

    await userEvent.click(next);

    await waitFor(() => expect(previous).toBeEnabled());
  },
};
