"use client";

import { useSnapshotHistoryPrefetch } from "@/lib/orpc/useSnapshotHistoryPrefetch";

import { SnapshotSidebarTabTrigger } from "./SnapshotSidebarTabsList";

type SnapshotHistoryTabTriggerProps = {
  snapshotId: string;
};

export const SnapshotHistoryTabTrigger = ({ snapshotId }: SnapshotHistoryTabTriggerProps) => {
  const prefetchHistory = useSnapshotHistoryPrefetch(snapshotId);

  return (
    <SnapshotSidebarTabTrigger
      value="history"
      onPointerEnter={prefetchHistory}
      onPointerDown={prefetchHistory}
      onFocus={prefetchHistory}
    >
      History
    </SnapshotSidebarTabTrigger>
  );
};
