"use client";

import Link from "next/link";
import { useState } from "react";

import { DropdownMenuItem } from "@ovr/ui/components/dropdown-menu";
import { FastForwardIcon, Icon, RefreshCwIcon } from "@ovr/ui/components/icon";

import { SnapshotActionsMenu } from "./SnapshotActionsMenu";
import { SnapshotDiffMenuItem } from "./SnapshotDiffSwitch";
import { SnapshotRebuildDialog } from "./SnapshotRebuildButton";
import { SnapshotZoomMenuItem } from "./SnapshotZoomButton";

export type BuildSnapshotActionsMenuProps = {
  buildId: string;
  snapshotId: string;
  hasDiff: boolean;
  canZoom: boolean;
  latestBuildHref: string | null;
  canRebuild: boolean;
  className?: string;
};

export const BuildSnapshotActionsMenu = ({
  buildId,
  snapshotId,
  hasDiff,
  canZoom,
  latestBuildHref,
  canRebuild,
  className,
}: BuildSnapshotActionsMenuProps) => {
  const [rebuildOpen, setRebuildOpen] = useState(false);

  return (
    <>
      <SnapshotActionsMenu className={className}>
        {hasDiff ? <SnapshotDiffMenuItem /> : null}
        {canZoom ? <SnapshotZoomMenuItem /> : null}
        {latestBuildHref ? (
          <DropdownMenuItem render={<Link href={latestBuildHref} />}>
            <Icon icon={FastForwardIcon} />
            view latest build
          </DropdownMenuItem>
        ) : null}
        {canRebuild ? (
          <DropdownMenuItem onClick={() => setRebuildOpen(true)}>
            <Icon icon={RefreshCwIcon} />
            rebuild
          </DropdownMenuItem>
        ) : null}
      </SnapshotActionsMenu>
      <SnapshotRebuildDialog
        buildId={buildId}
        snapshotId={snapshotId}
        open={rebuildOpen}
        onOpenChange={setRebuildOpen}
      />
    </>
  );
};
