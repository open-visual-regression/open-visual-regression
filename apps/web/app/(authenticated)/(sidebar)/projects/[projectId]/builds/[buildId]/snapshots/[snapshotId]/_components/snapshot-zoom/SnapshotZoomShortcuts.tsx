"use client";

import { useFormatForDisplay } from "@tanstack/react-hotkeys";

import { KeyHint } from "@ovr/ui/components/key-hint";
import { Typography } from "@ovr/ui/components/typography";

import { TOGGLE_DIFF_HOTKEY, TOGGLE_SNAPSHOT_HOTKEY } from "../hotkeys";

export type SnapshotZoomShortcutsProps = {
  canToggleSnapshot: boolean;
  hasDiff: boolean;
};

export const SnapshotZoomShortcuts = ({
  canToggleSnapshot,
  hasDiff,
}: SnapshotZoomShortcutsProps) => {
  const formatForDisplay = useFormatForDisplay();

  if (!canToggleSnapshot && !hasDiff) {
    return null;
  }

  return (
    <div className="hidden shrink-0 items-center gap-4 border-t border-ovr-border-subtle px-4 py-2 lg:flex">
      {canToggleSnapshot ? (
        <div className="flex items-center gap-2">
          <KeyHint>{formatForDisplay(TOGGLE_SNAPSHOT_HOTKEY)}</KeyHint>
          <Typography variant="caption">toggle snapshot</Typography>
        </div>
      ) : null}
      {hasDiff ? (
        <div className="flex items-center gap-2">
          <KeyHint>{formatForDisplay(TOGGLE_DIFF_HOTKEY)}</KeyHint>
          <Typography variant="caption">toggle diff</Typography>
        </div>
      ) : null}
    </div>
  );
};
