import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";
import { TabsContent } from "@ovr/ui/components/tabs";

import { SnapshotHistoryTabTrigger } from "./SnapshotHistoryTabTrigger";
import { SnapshotInsightsTabTrigger } from "./SnapshotInsightsTabTrigger";
import { SnapshotSidebarHistoryContent } from "./SnapshotSidebarHistoryContent";
import { SnapshotSidebarInsightsContent } from "./SnapshotSidebarInsightsContent";
import { SnapshotSidebarLogsContent } from "./SnapshotSidebarLogsContent";
import { SnapshotSidebarTabs } from "./SnapshotSidebarTabs";
import { SnapshotSidebarTabsList, SnapshotSidebarTabTrigger } from "./SnapshotSidebarTabsList";

type SnapshotSidebarContentProps = {
  snapshot: SnapshotSchema;
};

export const SnapshotSidebarContent = ({ snapshot }: SnapshotSidebarContentProps) => (
  <SnapshotSidebarTabs tabs={["history", "insights", "logs"]}>
    <SnapshotSidebarTabsList>
      <SnapshotHistoryTabTrigger snapshotId={snapshot.id} />
      <SnapshotInsightsTabTrigger snapshotId={snapshot.id} align="end" />
      <SnapshotSidebarTabTrigger value="logs">Logs</SnapshotSidebarTabTrigger>
    </SnapshotSidebarTabsList>
    <TabsContent value="history" className="pt-3">
      <SnapshotSidebarHistoryContent projectId={snapshot.project.id} snapshotId={snapshot.id} />
    </TabsContent>
    <TabsContent value="insights" className="pt-3">
      <SnapshotSidebarInsightsContent
        projectId={snapshot.project.id}
        snapshotId={snapshot.id}
        viewportName={snapshot.viewportName}
        captureDurationMs={snapshot.captureDurationMs}
        align="end"
      />
    </TabsContent>
    <TabsContent value="logs" className="pt-3">
      <SnapshotSidebarLogsContent snapshot={snapshot} />
    </TabsContent>
  </SnapshotSidebarTabs>
);
