"use client";

import type { SnapshotHistoryAlign } from "@ovr/api/contracts/snapshots";

import { useSnapshotInsightsPrefetch } from "@/lib/orpc/useSnapshotInsightsPrefetch";

import { SnapshotSidebarTabTrigger } from "./SnapshotSidebarTabsList";

type SnapshotInsightsTabTriggerProps = {
  snapshotId: string;
  align: SnapshotHistoryAlign;
};

export const SnapshotInsightsTabTrigger = ({
  snapshotId,
  align,
}: SnapshotInsightsTabTriggerProps) => {
  const prefetchInsights = useSnapshotInsightsPrefetch({ snapshotId, align });

  return (
    <SnapshotSidebarTabTrigger
      value="insights"
      onPointerEnter={prefetchInsights}
      onPointerDown={prefetchInsights}
      onFocus={prefetchInsights}
    >
      Insights
    </SnapshotSidebarTabTrigger>
  );
};
