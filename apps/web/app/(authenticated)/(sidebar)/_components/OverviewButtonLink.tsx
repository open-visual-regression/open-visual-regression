import { ButtonSkeleton } from "@ovr/ui/components/button";
import { Icon, type LucideIcon } from "@ovr/ui/components/icon";

import { ButtonLink } from "@/lib/components/button-link/ButtonLink";

type OverviewButtonLinkProps = {
  href: string;
  icon: LucideIcon;
  label: string;
};

export const OverviewButtonLink = ({ href, icon, label }: OverviewButtonLinkProps) => (
  <ButtonLink href={href} variant="outline" color="neutral" className="h-full">
    <Icon icon={icon} data-icon="inline-start" />
    {label}
  </ButtonLink>
);

type OverviewButtonLinkSkeletonProps = Pick<OverviewButtonLinkProps, "icon" | "label">;

export const OverviewButtonLinkSkeleton = ({ icon, label }: OverviewButtonLinkSkeletonProps) => (
  <ButtonSkeleton className="h-full">
    <Icon icon={icon} data-icon="inline-start" />
    {label}
  </ButtonSkeleton>
);
