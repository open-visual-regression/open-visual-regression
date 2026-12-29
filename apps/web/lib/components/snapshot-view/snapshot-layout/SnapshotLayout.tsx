"use client";

import type { DiffSchema } from "@ovr/api/contracts/diffs";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { useSnapshotHistoryPrefetch } from "@/lib/orpc/useSnapshotHistoryPrefetch";
import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";
import { type SnapshotFilters } from "@/lib/utils/snapshotFilters";

import { SnapshotActionsRow } from "../snapshot-actions/SnapshotActionsRow";
import { SnapshotSidebar } from "../snapshot-sidebar/SnapshotSidebar";
import { SnapshotZoomProvider } from "../snapshot-zoom/snapshot-zoom";
import { SnapshotShell } from "./SnapshotShell";

export type SnapshotLayoutProps = {
  snapshot: SnapshotSchema;
  diff: DiffSchema | null;
  backPath: string;
  snapshotsPath: string;
  latestBuildId: string | null;
  prevSnapshotId: string | null;
  nextSnapshotId: string | null;
  position: number | null;
  total: number | null;
  filters?: SnapshotFilters;
  canReview: boolean;
  hasVoted: boolean;
  sidebar: React.ReactNode;
  children: React.ReactNode;
};

export const SnapshotLayout = ({
  snapshot,
  diff,
  backPath,
  snapshotsPath,
  latestBuildId,
  prevSnapshotId,
  nextSnapshotId,
  position,
  total,
  filters,
  canReview,
  hasVoted,
  sidebar,
  children,
}: SnapshotLayoutProps) => {
  const { sidebarOpen, setSidebarOpen } = useSnapshotPreferences();
  const prefetchHistory = useSnapshotHistoryPrefetch(snapshot.id);

  const toggleSidebar = () => {
    if (!sidebarOpen) {
      prefetchHistory();
    }

    setSidebarOpen(!sidebarOpen);
  };

  return (
    <SnapshotZoomProvider>
      <SnapshotShell
        actions={
          <SnapshotActionsRow
            diff={diff}
            snapshot={snapshot}
            backPath={backPath}
            snapshotsPath={snapshotsPath}
            latestBuildId={latestBuildId}
            prevSnapshotId={prevSnapshotId}
            nextSnapshotId={nextSnapshotId}
            position={position}
            total={total}
            filters={filters}
            canReview={canReview}
            hasVoted={hasVoted}
            sidebarCollapsed={!sidebarOpen}
            onToggleSidebar={toggleSidebar}
          />
        }
        sidebar={<SnapshotSidebar collapsed={!sidebarOpen}>{sidebar}</SnapshotSidebar>}
      >
        {children}
      </SnapshotShell>
    </SnapshotZoomProvider>
  );
};
