import { ButtonSkeleton } from "@ovr/ui/components/button";
import { EllipsisIcon, Icon } from "@ovr/ui/components/icon";

import { ButtonLink } from "@/lib/components/button-link/ButtonLink";

import { OVERVIEW_LINKS } from "./overviewLinks";
import { OverviewLinksMenu } from "./OverviewLinksMenu";

type OverviewButtonLinksLayoutProps = {
  children: React.ReactNode;
};

const OverviewButtonLinksLayout = ({ children }: OverviewButtonLinksLayoutProps) => (
  <ul className="hidden gap-2 md:flex">{children}</ul>
);

export const OverviewButtonLinksList = () => (
  <>
    <OverviewButtonLinksLayout>
      {OVERVIEW_LINKS.map(({ href, icon, label }) => (
        <li key={href}>
          <ButtonLink href={href} variant="outline" color="neutral">
            <Icon icon={icon} data-icon="inline-start" />
            {label}
          </ButtonLink>
        </li>
      ))}
    </OverviewButtonLinksLayout>
    <OverviewLinksMenu className="md:hidden" />
  </>
);

export const OverviewButtonLinksListSkeleton = () => (
  <>
    <OverviewButtonLinksLayout>
      {OVERVIEW_LINKS.map(({ href, icon, label }) => (
        <li key={href} aria-hidden>
          <ButtonSkeleton>
            <Icon icon={icon} data-icon="inline-start" />
            {label}
          </ButtonSkeleton>
        </li>
      ))}
    </OverviewButtonLinksLayout>
    <ButtonSkeleton size="icon" className="md:hidden">
      <Icon icon={EllipsisIcon} />
    </ButtonSkeleton>
  </>
);
