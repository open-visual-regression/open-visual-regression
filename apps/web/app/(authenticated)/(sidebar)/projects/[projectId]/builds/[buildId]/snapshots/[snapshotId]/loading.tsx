import { Suspense } from "react";

import { Skeleton } from "@ovr/ui/components/skeleton";

import { SnapshotActionsRowSkeleton } from "@/lib/components/snapshot-view/snapshot-actions/SnapshotActionsRow";
import { SnapshotHeaderSkeleton } from "@/lib/components/snapshot-view/snapshot-header/SnapshotHeader";
import { SnapshotShell } from "@/lib/components/snapshot-view/snapshot-layout/SnapshotShell";
import { SnapshotSidebarSkeleton } from "@/lib/components/snapshot-view/snapshot-sidebar/SnapshotSidebarSkeleton";

export default function Loading() {
  return (
    <SnapshotShell
      actions={<SnapshotActionsRowSkeleton />}
      sidebar={
        // The sidebar's open state comes from a cookie, which a prerendered shell can't read.
        // Until it can, show the default: collapsed, which takes no space.
        <Suspense fallback={null}>
          <SnapshotSidebarSkeleton />
        </Suspense>
      }
    >
      <SnapshotHeaderSkeleton />
      <Skeleton className="min-h-0 flex-1 rounded-card" />
    </SnapshotShell>
  );
}
