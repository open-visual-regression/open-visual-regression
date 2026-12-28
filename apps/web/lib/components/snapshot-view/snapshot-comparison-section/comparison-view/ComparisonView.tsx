"use client";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import type {
  BaselineSnapshotPaneData,
  DiffImages,
  SnapshotPaneData,
} from "../../snapshot-pane/types";
import { SnapshotZoomDialog } from "../../snapshot-zoom/SnapshotZoomDialog";
import { SplitView } from "./SplitView";

export type ComparisonViewProps = {
  baseline: BaselineSnapshotPaneData;
  newSnapshot: SnapshotPaneData;
  diffImages: DiffImages;
};

export const ComparisonView = ({ baseline, newSnapshot, diffImages }: ComparisonViewProps) => {
  const { showDiff } = useSnapshotPreferences();

  return (
    <SnapshotZoomDialog baseline={baseline} newSnapshot={newSnapshot} diffImages={diffImages}>
      <SplitView
        baseline={baseline}
        newSnapshot={newSnapshot}
        diffImages={diffImages}
        showDiff={showDiff}
      />
    </SnapshotZoomDialog>
  );
};
