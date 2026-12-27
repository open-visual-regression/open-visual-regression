import type { ComponentProps } from "react";

import { BoxIcon, CameraIcon, FolderIcon } from "@ovr/ui/components/icon";

import { OverviewButtonLink, OverviewButtonLinkSkeleton } from "./OverviewButtonLink";

const OVERVIEW_LINKS = [
  { href: "/projects", icon: FolderIcon, label: "projects" },
  { href: "/builds", icon: BoxIcon, label: "builds" },
  { href: "/snapshots", icon: CameraIcon, label: "snapshots" },
];

type OverviewButtonLinksLayoutProps = {
  children: React.ReactNode;
};

const OverviewButtonLinksLayout = ({ children }: OverviewButtonLinksLayoutProps) => (
  <ul className="flex flex-wrap gap-2">{children}</ul>
);

type OverviewButtonLinksItemProps = Pick<ComponentProps<"li">, "aria-hidden" | "children">;

const OverviewButtonLinksItem = (props: OverviewButtonLinksItemProps) => (
  <li className="grid h-10 flex-1 md:h-8 md:flex-none" {...props} />
);

export const OverviewButtonLinksList = () => (
  <OverviewButtonLinksLayout>
    {OVERVIEW_LINKS.map(({ href, icon, label }) => (
      <OverviewButtonLinksItem key={href}>
        <OverviewButtonLink href={href} icon={icon} label={label} />
      </OverviewButtonLinksItem>
    ))}
  </OverviewButtonLinksLayout>
);

export const OverviewButtonLinksListSkeleton = () => (
  <OverviewButtonLinksLayout>
    {OVERVIEW_LINKS.map(({ href, icon, label }) => (
      <OverviewButtonLinksItem key={href} aria-hidden>
        <OverviewButtonLinkSkeleton icon={icon} label={label} />
      </OverviewButtonLinksItem>
    ))}
  </OverviewButtonLinksLayout>
);
