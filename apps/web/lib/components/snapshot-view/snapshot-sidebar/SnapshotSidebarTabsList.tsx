import { TabsList, TabsTrigger } from "@ovr/ui/components/tabs";

import type { SnapshotSidebarTab } from "@/lib/preferences/snapshotPreferences";

type SnapshotSidebarTabsListProps = {
  children: React.ReactNode;
};

export const SnapshotSidebarTabsList = ({ children }: SnapshotSidebarTabsListProps) => (
  <TabsList variant="line">{children}</TabsList>
);

type SnapshotSidebarTabTriggerProps = React.ComponentProps<typeof TabsTrigger> & {
  value: SnapshotSidebarTab;
};

export const SnapshotSidebarTabTrigger = (props: SnapshotSidebarTabTriggerProps) => (
  <TabsTrigger {...props} className="px-2 sm:px-5" />
);
