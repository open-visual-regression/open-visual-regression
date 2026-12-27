import { BoxIcon, CameraIcon, FolderIcon, type LucideIcon } from "@ovr/ui/components/icon";

type OverviewLink = {
  href: string;
  icon: LucideIcon;
  label: string;
};

const OVERVIEW_LINKS: OverviewLink[] = [
  { href: "/projects", icon: FolderIcon, label: "projects" },
  { href: "/builds", icon: BoxIcon, label: "builds" },
  { href: "/snapshots", icon: CameraIcon, label: "snapshots" },
];

export { OVERVIEW_LINKS };
export type { OverviewLink };
