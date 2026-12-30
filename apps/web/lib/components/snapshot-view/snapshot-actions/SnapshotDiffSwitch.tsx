"use client";

import { useHotkey } from "@tanstack/react-hotkeys";

import { DropdownMenuItem } from "@ovr/ui/components/dropdown-menu";
import { EyeIcon, EyeOffIcon, Icon } from "@ovr/ui/components/icon";
import { Switch } from "@ovr/ui/components/switch";
import { Typography } from "@ovr/ui/components/typography";
import { cn } from "@ovr/ui/lib/utils";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import { TOGGLE_DIFF_HOTKEY } from "../hotkeys";

export type SnapshotDiffSwitchProps = {
  className?: string;
};

export const SnapshotDiffSwitch = ({ className }: SnapshotDiffSwitchProps) => {
  const { showDiff, setShowDiff } = useSnapshotPreferences();
  useHotkey(TOGGLE_DIFF_HOTKEY, () => setShowDiff(!showDiff));

  return (
    <label className={cn("flex items-center gap-2", className)}>
      <Typography variant="caption">diff</Typography>
      <Switch checked={showDiff} onCheckedChange={setShowDiff} />
    </label>
  );
};

export const SnapshotDiffMenuItem = () => {
  const { showDiff, setShowDiff } = useSnapshotPreferences();

  return (
    <DropdownMenuItem onClick={() => setShowDiff(!showDiff)}>
      <Icon icon={showDiff ? EyeOffIcon : EyeIcon} />
      {showDiff ? "hide diff" : "show diff"}
    </DropdownMenuItem>
  );
};
