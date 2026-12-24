import type { Meta, StoryObj } from "@storybook/react-vite";
import { InfoIcon } from "lucide-react";

import { Banner, BannerLink, BannerMessage } from "../banner";

const meta: Meta<typeof Banner> = {
  title: "UI/Banner",
  component: Banner,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Banner>;

type SectionProps = { label: string; children: React.ReactNode };

const Section = ({ label, children }: SectionProps) => (
  <div className="space-y-2">
    <p className="font-mono text-[11px] text-muted-foreground">{label}</p>
    <div className="flex flex-col gap-2">{children}</div>
  </div>
);

export const Default: Story = {
  render: () => (
    <Banner>
      <InfoIcon />
      <BannerMessage>
        Visual review moves to <BannerLink href="https://example.com">#ui-reviews</BannerLink> on
        Monday.
      </BannerMessage>
    </Banner>
  ),
};

export const KitchenSink: Story = {
  render: () => (
    <div className="space-y-8 py-6">
      <Section label="message only">
        <Banner>
          <InfoIcon />
          <BannerMessage>Scheduled maintenance on Saturday from 18:00 UTC.</BannerMessage>
        </Banner>
      </Section>
      <Section label="with links">
        <Banner>
          <InfoIcon />
          <BannerMessage>
            Scheduled maintenance on Saturday from 18:00 UTC. See the{" "}
            <BannerLink href="https://example.com">status page</BannerLink> or ask in{" "}
            <BannerLink href="https://example.com">#ops</BannerLink>.
          </BannerMessage>
        </Banner>
      </Section>
      <Section label="long message wraps">
        <div className="max-w-sm">
          <Banner>
            <InfoIcon />
            <BannerMessage>
              Builds submitted during the maintenance window will queue and start automatically once
              it ends, so there is no need to resubmit them. Questions go to{" "}
              <BannerLink href="https://example.com">
                #a-very-long-channel-name-for-maintenance-questions
              </BannerLink>
              .
            </BannerMessage>
          </Banner>
        </div>
      </Section>
    </div>
  ),
};
