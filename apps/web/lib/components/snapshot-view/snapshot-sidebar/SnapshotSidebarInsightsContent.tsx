import type { SnapshotHistoryAlign } from "@ovr/api/contracts/snapshots";

import { SnapshotDurationCard } from "./SnapshotDurationCard";
import { SnapshotRecentHistoryCard } from "./SnapshotRecentHistoryCard";

type SnapshotSidebarInsightsContentProps = {
  projectId: string;
  snapshotId: string;
  viewportName: string;
  align: SnapshotHistoryAlign;
};

export const SnapshotSidebarInsightsContent = ({
  projectId,
  snapshotId,
  viewportName,
  align,
}: SnapshotSidebarInsightsContentProps) => (
  <div className="flex flex-col gap-3 px-3 pb-3">
    <SnapshotRecentHistoryCard projectId={projectId} snapshotId={snapshotId} align={align} />
    <SnapshotDurationCard
      projectId={projectId}
      snapshotId={snapshotId}
      viewportName={viewportName}
      align={align}
    />
  </div>
);
