"use client";

import { Button } from "@ovr/ui/components/button";
import { ArrowLeftFromLineIcon, ArrowRightToLineIcon, Icon } from "@ovr/ui/components/icon";

import { useSnapshotHistoryPrefetch } from "@/lib/orpc/useSnapshotHistoryPrefetch";
import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

export type SnapshotSidebarToggleProps = {
  snapshotId: string;
};

export const SnapshotSidebarToggle = ({ snapshotId }: SnapshotSidebarToggleProps) => {
  const { sidebarOpen, setSidebarOpen } = useSnapshotPreferences();
  const prefetchHistory = useSnapshotHistoryPrefetch(snapshotId);

  const handleClick = () => {
    if (!sidebarOpen) {
      prefetchHistory();
    }

    setSidebarOpen(!sidebarOpen);
  };

  return (
    <Button
      variant="outline"
      color="neutral"
      size="icon-sm"
      onClick={handleClick}
      aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
    >
      <Icon icon={sidebarOpen ? ArrowRightToLineIcon : ArrowLeftFromLineIcon} />
    </Button>
  );
};
