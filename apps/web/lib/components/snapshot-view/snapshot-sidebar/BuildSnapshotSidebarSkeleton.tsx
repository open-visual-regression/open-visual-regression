"use client";

import { TabsContent } from "@ovr/ui/components/tabs";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import { SnapshotDurationCardSkeleton } from "./SnapshotDurationCard";
import { SnapshotHistoryListSkeleton } from "./SnapshotHistoryList";
import { SnapshotLogsSkeleton } from "./SnapshotLogs";
import { SnapshotRecentHistoryCardSkeleton } from "./SnapshotRecentHistoryCard";
import { SnapshotReviewsSkeleton } from "./SnapshotReviews";
import { SnapshotSidebar } from "./SnapshotSidebar";
import { SnapshotSidebarTabs } from "./SnapshotSidebarTabs";
import { SnapshotSidebarTabsList, SnapshotSidebarTabTrigger } from "./SnapshotSidebarTabsList";

export const BuildSnapshotSidebarSkeleton = () => {
  const { sidebarOpen } = useSnapshotPreferences();

  return (
    <SnapshotSidebar collapsed={!sidebarOpen}>
      <SnapshotSidebarTabs tabs={["reviews", "history", "insights", "logs"]}>
        <SnapshotSidebarTabsList>
          <SnapshotSidebarTabTrigger value="reviews">Reviews</SnapshotSidebarTabTrigger>
          <SnapshotSidebarTabTrigger value="history">History</SnapshotSidebarTabTrigger>
          <SnapshotSidebarTabTrigger value="insights">Insights</SnapshotSidebarTabTrigger>
          <SnapshotSidebarTabTrigger value="logs">Logs</SnapshotSidebarTabTrigger>
        </SnapshotSidebarTabsList>
        <TabsContent value="reviews" className="px-3 pt-3">
          <SnapshotReviewsSkeleton />
        </TabsContent>
        <TabsContent value="history" className="px-3 pt-3 pb-3">
          <SnapshotHistoryListSkeleton />
        </TabsContent>
        <TabsContent value="insights" className="flex flex-col gap-3 px-3 pt-3 pb-3">
          <SnapshotRecentHistoryCardSkeleton />
          <SnapshotDurationCardSkeleton />
        </TabsContent>
        <TabsContent value="logs" className="px-3 pt-3">
          <SnapshotLogsSkeleton />
        </TabsContent>
      </SnapshotSidebarTabs>
    </SnapshotSidebar>
  );
};
