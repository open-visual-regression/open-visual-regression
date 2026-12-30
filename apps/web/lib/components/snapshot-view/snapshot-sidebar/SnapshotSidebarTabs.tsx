"use client";

import { Tabs } from "@ovr/ui/components/tabs";

import {
  isSnapshotSidebarTab,
  type SnapshotSidebarTab,
} from "@/lib/preferences/snapshotPreferences";
import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

type SnapshotSidebarTabsProps = {
  tabs: [SnapshotSidebarTab, ...SnapshotSidebarTab[]];
  children: React.ReactNode;
};

export const SnapshotSidebarTabs = ({ tabs, children }: SnapshotSidebarTabsProps) => {
  const { sidebarTab, setSidebarTab } = useSnapshotPreferences();

  return (
    <Tabs
      value={tabs.includes(sidebarTab) ? sidebarTab : tabs[0]}
      onValueChange={(value) => {
        if (isSnapshotSidebarTab(value)) {
          setSidebarTab(value);
        }
      }}
      className="gap-0"
    >
      {children}
    </Tabs>
  );
};
