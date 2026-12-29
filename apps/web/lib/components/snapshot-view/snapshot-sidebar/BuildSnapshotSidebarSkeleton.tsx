"use client";

import { TabsContent } from "@ovr/ui/components/tabs";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import { SnapshotHistoryListSkeleton } from "./SnapshotHistoryList";
import { SnapshotLogsSkeleton } from "./SnapshotLogs";
import { SnapshotReviewsSkeleton } from "./SnapshotReviews";
import { SnapshotSidebar } from "./SnapshotSidebar";
import { SnapshotSidebarTabs } from "./SnapshotSidebarTabs";
import { SnapshotSidebarTabsList, SnapshotSidebarTabTrigger } from "./SnapshotSidebarTabsList";

export const BuildSnapshotSidebarSkeleton = () => {
  const { sidebarOpen } = useSnapshotPreferences();

  return (
    <SnapshotSidebar collapsed={!sidebarOpen}>
      <SnapshotSidebarTabs>
        <SnapshotSidebarTabsList>
          <SnapshotSidebarTabTrigger value="reviews">Reviews</SnapshotSidebarTabTrigger>
          <SnapshotSidebarTabTrigger value="logs">Logs</SnapshotSidebarTabTrigger>
          <SnapshotSidebarTabTrigger value="history">History</SnapshotSidebarTabTrigger>
        </SnapshotSidebarTabsList>
        <TabsContent value="reviews" className="px-3 pt-3">
          <SnapshotReviewsSkeleton />
        </TabsContent>
        <TabsContent value="logs" className="px-3 pt-3">
          <SnapshotLogsSkeleton />
        </TabsContent>
        <TabsContent value="history" className="px-3 pt-3 pb-3">
          <SnapshotHistoryListSkeleton />
        </TabsContent>
      </SnapshotSidebarTabs>
    </SnapshotSidebar>
  );
};
