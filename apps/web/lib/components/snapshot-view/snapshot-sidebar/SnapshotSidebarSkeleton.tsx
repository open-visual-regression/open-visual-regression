"use client";

import { TabsContent } from "@ovr/ui/components/tabs";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import { SnapshotHistoryListSkeleton } from "./SnapshotHistoryList";
import { SnapshotLogsSkeleton } from "./SnapshotLogs";
import { SnapshotSidebar } from "./SnapshotSidebar";
import { SnapshotSidebarTabs } from "./SnapshotSidebarTabs";
import { SnapshotSidebarTabsList, SnapshotSidebarTabTrigger } from "./SnapshotSidebarTabsList";

export const SnapshotSidebarSkeleton = () => {
  const { sidebarOpen } = useSnapshotPreferences();

  return (
    <SnapshotSidebar collapsed={!sidebarOpen}>
      <SnapshotSidebarTabs tabs={["history", "logs"]}>
        <SnapshotSidebarTabsList>
          <SnapshotSidebarTabTrigger value="history">History</SnapshotSidebarTabTrigger>
          <SnapshotSidebarTabTrigger value="logs">Logs</SnapshotSidebarTabTrigger>
        </SnapshotSidebarTabsList>
        <TabsContent value="history" className="px-3 pt-3 pb-3">
          <SnapshotHistoryListSkeleton />
        </TabsContent>
        <TabsContent value="logs" className="px-3 pt-3">
          <SnapshotLogsSkeleton />
        </TabsContent>
      </SnapshotSidebarTabs>
    </SnapshotSidebar>
  );
};
