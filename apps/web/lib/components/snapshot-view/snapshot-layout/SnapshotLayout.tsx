"use client";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import { SnapshotSidebar } from "../snapshot-sidebar/SnapshotSidebar";
import { SnapshotZoomProvider } from "../snapshot-zoom/snapshot-zoom";
import { SnapshotShell } from "./SnapshotShell";

export type SnapshotLayoutProps = {
  actions: React.ReactNode;
  sidebar: React.ReactNode;
  children: React.ReactNode;
};

export const SnapshotLayout = ({ actions, sidebar, children }: SnapshotLayoutProps) => {
  const { sidebarOpen } = useSnapshotPreferences();

  return (
    <SnapshotZoomProvider>
      <SnapshotShell
        actions={actions}
        sidebar={<SnapshotSidebar collapsed={!sidebarOpen}>{sidebar}</SnapshotSidebar>}
      >
        {children}
      </SnapshotShell>
    </SnapshotZoomProvider>
  );
};
