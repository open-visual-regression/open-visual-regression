"use client";

import { Button } from "@ovr/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@ovr/ui/components/dropdown-menu";
import { EllipsisIcon, Icon } from "@ovr/ui/components/icon";
import { cn } from "@ovr/ui/lib/utils";

export type SnapshotActionsMenuProps = {
  className?: string;
  children: React.ReactNode;
};

export const SnapshotActionsMenu = ({ className, children }: SnapshotActionsMenuProps) => (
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
      {children}
    </DropdownMenuContent>
  </DropdownMenu>
);
