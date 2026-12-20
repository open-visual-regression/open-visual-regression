"use client";

import { Switch } from "@ovr/ui/components/switch";
import { Typography } from "@ovr/ui/components/typography";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

export type ComparisonControlsProps = {
  /** Whether the snapshot has a diff to show over the images. */
  hasDiff: boolean;
};

export const ComparisonControls = ({ hasDiff }: ComparisonControlsProps) => {
  const { showDiff, setShowDiff } = useSnapshotPreferences();

  if (!hasDiff) {
    return null;
  }

  return (
    <div className="flex w-full items-center justify-end gap-4 sm:ml-auto sm:w-auto">
      <label className="flex items-center gap-2">
        <Typography variant="caption">diff</Typography>
        <Switch checked={showDiff} onCheckedChange={setShowDiff} />
      </label>
    </div>
  );
};
