import { SnapshotRecentHistoryCard } from "./SnapshotRecentHistoryCard";

type SnapshotSidebarInsightsContentProps = React.ComponentProps<typeof SnapshotRecentHistoryCard>;

export const SnapshotSidebarInsightsContent = (props: SnapshotSidebarInsightsContentProps) => (
  <div className="flex flex-col gap-3 px-3 pb-3">
    <SnapshotRecentHistoryCard {...props} />
  </div>
);
