import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "../button";
import { ButtonGroup } from "../button-group";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpNarrowWideIcon,
  ChevronDownIcon,
  Icon,
} from "../icon";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../select";

const meta: Meta<typeof ButtonGroup> = {
  title: "UI/ButtonGroup",
  component: ButtonGroup,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof ButtonGroup>;

type SectionProps = { label: string; children: React.ReactNode };

const Section = ({ label, children }: SectionProps) => (
  <div className="space-y-1">
    <p className="font-mono text-[11px] text-muted-foreground">{label}</p>
    {children}
  </div>
);

export const KitchenSink: Story = {
  render: () => (
    <div className="space-y-6 p-6">
      <Section label="buttons">
        <ButtonGroup aria-label="builds">
          <Button variant="outline" color="neutral">
            <Icon icon={ArrowLeftIcon} data-icon="inline-start" />
            older
          </Button>
          <Button variant="outline" color="neutral">
            latest
          </Button>
          <Button variant="outline" color="neutral">
            newer
            <Icon icon={ArrowRightIcon} data-icon="inline-end" />
          </Button>
        </ButtonGroup>
      </Section>

      <Section label="button with an icon button">
        <ButtonGroup aria-label="rebuild">
          <Button variant="outline" color="neutral">
            rebuild
          </Button>
          <Button variant="outline" color="neutral" size="icon" aria-label="more ways to rebuild">
            <Icon icon={ChevronDownIcon} />
          </Button>
        </ButtonGroup>
      </Section>

      <Section label="select with an icon button">
        <ButtonGroup aria-label="sort">
          <Select defaultValue="name">
            <SelectTrigger aria-label="sort by">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">name</SelectItem>
              <SelectItem value="date">date</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" color="neutral" size="icon" aria-label="ascending">
            <Icon icon={ArrowUpNarrowWideIcon} />
          </Button>
        </ButtonGroup>
      </Section>
    </div>
  ),
};
