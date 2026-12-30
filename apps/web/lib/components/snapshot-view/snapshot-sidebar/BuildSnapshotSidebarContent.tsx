import type { ListReviewsOutputSchema } from "@ovr/api/contracts/diffs";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";
import { TabsContent } from "@ovr/ui/components/tabs";

import { getCachedSession } from "@/lib/auth/session";

import { SnapshotHistoryTabTrigger } from "./SnapshotHistoryTabTrigger";
import { SnapshotInsightsTabTrigger } from "./SnapshotInsightsTabTrigger";
import { SnapshotReviews } from "./SnapshotReviews";
import { SnapshotSidebarHistoryContent } from "./SnapshotSidebarHistoryContent";
import { SnapshotSidebarInsightsContent } from "./SnapshotSidebarInsightsContent";
import { SnapshotSidebarLogsContent } from "./SnapshotSidebarLogsContent";
import { SnapshotSidebarTabs } from "./SnapshotSidebarTabs";
import { SnapshotSidebarTabsList, SnapshotSidebarTabTrigger } from "./SnapshotSidebarTabsList";

type BuildSnapshotSidebarContentProps = {
  projectId: string;
  snapshot: SnapshotSchema;
  diffId: string | null;
  reviews: ListReviewsOutputSchema;
};

export const BuildSnapshotSidebarContent = async ({
  projectId,
  snapshot,
  diffId,
  reviews,
}: BuildSnapshotSidebarContentProps) => {
  const session = await getCachedSession();

  return (
    <SnapshotSidebarTabs tabs={["reviews", "history", "insights", "logs"]}>
      <SnapshotSidebarTabsList>
        <SnapshotSidebarTabTrigger value="reviews">Reviews</SnapshotSidebarTabTrigger>
        <SnapshotHistoryTabTrigger snapshotId={snapshot.id} />
        <SnapshotInsightsTabTrigger snapshotId={snapshot.id} align="center" />
        <SnapshotSidebarTabTrigger value="logs">Logs</SnapshotSidebarTabTrigger>
      </SnapshotSidebarTabsList>
      <TabsContent value="reviews" className="px-3 pt-3">
        <SnapshotReviews
          reviews={reviews.reviews}
          requiredReviewerCount={reviews.requiredReviewerCount}
          diffId={diffId}
          currentUserId={session?.user.id}
          role={session?.user.role}
        />
      </TabsContent>
      <TabsContent value="history" className="pt-3">
        <SnapshotSidebarHistoryContent projectId={projectId} snapshotId={snapshot.id} />
      </TabsContent>
      <TabsContent value="insights" className="pt-3">
        <SnapshotSidebarInsightsContent
          projectId={projectId}
          snapshotId={snapshot.id}
          viewportName={snapshot.viewportName}
          captureDurationMs={snapshot.captureDurationMs}
          align="center"
        />
      </TabsContent>
      <TabsContent value="logs" className="pt-3">
        <SnapshotSidebarLogsContent snapshot={snapshot} />
      </TabsContent>
    </SnapshotSidebarTabs>
  );
};
