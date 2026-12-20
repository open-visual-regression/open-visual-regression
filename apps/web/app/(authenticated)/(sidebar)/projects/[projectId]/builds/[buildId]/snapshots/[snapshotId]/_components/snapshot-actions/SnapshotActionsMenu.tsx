"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@ovr/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ovr/ui/components/dropdown-menu";
import {
  EllipsisIcon,
  EyeIcon,
  EyeOffIcon,
  FastForwardIcon,
  Icon,
  RefreshCwIcon,
  ZoomInIcon,
} from "@ovr/ui/components/icon";
import { cn } from "@ovr/ui/lib/utils";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import { useSnapshotZoom } from "../snapshot-zoom/snapshot-zoom";
import { SnapshotRebuildDialog } from "./SnapshotRebuildButton";

export type SnapshotActionsMenuProps = {
  buildId: string;
  snapshotId: string;
  hasDiff: boolean;
  canZoom: boolean;
  latestBuildHref: string | null;
  canRebuild: boolean;
  className?: string;
};

// The actions row's secondary actions in one menu, for screens too narrow to show them as buttons.
export const SnapshotActionsMenu = ({
  buildId,
  snapshotId,
  hasDiff,
  canZoom,
  latestBuildHref,
  canRebuild,
  className,
}: SnapshotActionsMenuProps) => {
  const { showDiff, setShowDiff } = useSnapshotPreferences();
  const { setOpen: setZoomOpen, setView: setZoomView } = useSnapshotZoom();
  const [rebuildOpen, setRebuildOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              color="neutral"
              size="icon-sm"
              className={cn("shrink-0", className)}
            />
          }
          aria-label="more snapshot actions"
        >
          <Icon icon={EllipsisIcon} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto whitespace-nowrap">
          {hasDiff ? (
            <DropdownMenuItem onClick={() => setShowDiff(!showDiff)}>
              <Icon icon={showDiff ? EyeOffIcon : EyeIcon} />
              {showDiff ? "hide diff" : "show diff"}
            </DropdownMenuItem>
          ) : null}
          {canZoom ? (
            <DropdownMenuItem
              onClick={() => {
                setZoomView("new");
                setZoomOpen(true);
              }}
            >
              <Icon icon={ZoomInIcon} />
              zoom
            </DropdownMenuItem>
          ) : null}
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
        </DropdownMenuContent>
      </DropdownMenu>
      <SnapshotRebuildDialog
        buildId={buildId}
        snapshotId={snapshotId}
        open={rebuildOpen}
        onOpenChange={setRebuildOpen}
      />
    </>
  );
};
