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
import { EllipsisIcon, FastForwardIcon, Icon, RefreshCwIcon } from "@ovr/ui/components/icon";
import { cn } from "@ovr/ui/lib/utils";

import { SnapshotRebuildDialog } from "./SnapshotRebuildButton";

export type SnapshotActionsMenuProps = {
  buildId: string;
  snapshotId: string;
  latestBuildHref: string | null;
  canRebuild: boolean;
  className?: string;
};

// The actions row's secondary actions in one menu, for screens too narrow to show them as buttons.
export const SnapshotActionsMenu = ({
  buildId,
  snapshotId,
  latestBuildHref,
  canRebuild,
  className,
}: SnapshotActionsMenuProps) => {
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
