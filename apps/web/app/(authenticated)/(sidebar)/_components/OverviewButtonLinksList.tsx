import { BoxIcon, CameraIcon, FolderIcon } from "@ovr/ui/components/icon";

import { OverviewLinkCard, OverviewLinkCardSkeleton } from "./OverviewLinkCard";

type OverviewButtonLinksLayoutProps = {
  children: React.ReactNode;
};

const OverviewButtonLinksLayout = ({ children }: OverviewButtonLinksLayoutProps) => (
  <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">{children}</ul>
);

export const OverviewButtonLinksList = () => (
  <OverviewButtonLinksLayout>
    <OverviewLinkCard href="/projects" icon={FolderIcon} label="projects" />
    <OverviewLinkCard href="/builds" icon={BoxIcon} label="builds" />
    <OverviewLinkCard href="/snapshots" icon={CameraIcon} label="snapshots" />
  </OverviewButtonLinksLayout>
);

export const OverviewButtonLinksListSkeleton = () => (
  <OverviewButtonLinksLayout>
    <OverviewLinkCardSkeleton />
    <OverviewLinkCardSkeleton />
    <OverviewLinkCardSkeleton />
  </OverviewButtonLinksLayout>
);
