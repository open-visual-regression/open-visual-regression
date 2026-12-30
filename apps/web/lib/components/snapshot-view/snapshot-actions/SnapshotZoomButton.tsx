"use client";

import { DropdownMenuItem } from "@ovr/ui/components/dropdown-menu";
import { Icon, ZoomInIcon } from "@ovr/ui/components/icon";

import { ResponsiveActionButton } from "@/lib/components/responsive-action-button/ResponsiveActionButton";

import { useSnapshotZoom } from "../snapshot-zoom/snapshot-zoom";

export type SnapshotZoomButtonProps = {
  className?: string;
};

export const SnapshotZoomButton = ({ className }: SnapshotZoomButtonProps) => {
  const { setOpen, setView } = useSnapshotZoom();

  return (
    <ResponsiveActionButton
      icon={ZoomInIcon}
      labelFrom="xl"
      className={className}
      onClick={() => {
        setView("new");
        setOpen(true);
      }}
    >
      zoom
    </ResponsiveActionButton>
  );
};

export const SnapshotZoomMenuItem = () => {
  const { setOpen, setView } = useSnapshotZoom();

  return (
    <DropdownMenuItem
      onClick={() => {
        setView("new");
        setOpen(true);
      }}
    >
      <Icon icon={ZoomInIcon} />
      zoom
    </DropdownMenuItem>
  );
};
