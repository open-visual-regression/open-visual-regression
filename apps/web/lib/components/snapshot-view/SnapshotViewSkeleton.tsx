import { Suspense } from "react";

import { Skeleton } from "@ovr/ui/components/skeleton";

import { ResponsiveActionButtonSkeleton } from "@/lib/components/responsive-action-button/ResponsiveActionButton";

import { SnapshotActionsRowSkeleton } from "./snapshot-actions/SnapshotActionsRow";
import { SnapshotHeaderSkeleton } from "./snapshot-header/SnapshotHeader";
import { SnapshotShell } from "./snapshot-layout/SnapshotShell";
import { SnapshotSidebarSkeleton } from "./snapshot-sidebar/SnapshotSidebarSkeleton";

export const SnapshotViewSkeleton = () => (
  <SnapshotShell
    actions={
      <SnapshotActionsRowSkeleton>
        <ResponsiveActionButtonSkeleton className="xl:w-18" />
      </SnapshotActionsRowSkeleton>
    }
    sidebar={
      <Suspense fallback={null}>
        <SnapshotSidebarSkeleton />
      </Suspense>
    }
  >
    <SnapshotHeaderSkeleton />
    <Skeleton className="min-h-0 flex-1 rounded-card" />
  </SnapshotShell>
);
