import { Suspense } from "react";

import { Skeleton } from "@ovr/ui/components/skeleton";

import { SnapshotActionsRowSkeleton } from "./snapshot-actions/SnapshotActionsRow";
import { SnapshotHeaderSkeleton } from "./snapshot-header/SnapshotHeader";
import { SnapshotShell } from "./snapshot-layout/SnapshotShell";
import { BuildSnapshotSidebarSkeleton } from "./snapshot-sidebar/BuildSnapshotSidebarSkeleton";

export const BuildSnapshotViewSkeleton = () => (
  <SnapshotShell
    actions={<SnapshotActionsRowSkeleton />}
    sidebar={
      // The sidebar's open state comes from a cookie, which a prerendered shell can't read.
      // Until it can, show the default: collapsed, which takes no space.
      <Suspense fallback={null}>
        <BuildSnapshotSidebarSkeleton />
      </Suspense>
    }
  >
    <SnapshotHeaderSkeleton />
    <Skeleton className="min-h-0 flex-1 rounded-card" />
  </SnapshotShell>
);
