import type { BaselineSnapshotSchema, DiffSchema } from "@ovr/api/contracts/diffs";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { getStoragePath } from "@/lib/utils/storage";

import { toImageSize } from "../snapshot-pane/canvasSize";
import { diffImagesOf } from "../snapshot-pane/diffImages";
import { SnapshotZoomDialog } from "../snapshot-zoom/SnapshotZoomDialog";
import { ComparisonView } from "./comparison-view/ComparisonView";
import { NewSnapshotPane } from "./comparison-view/NewSnapshotPane";

export type SnapshotComparisonSectionProps = {
  snapshot: SnapshotSchema;
  diff: DiffSchema | null;
  baseline: BaselineSnapshotSchema | null;
};

export const SnapshotComparisonSection = ({
  snapshot,
  diff,
  baseline,
}: SnapshotComparisonSectionProps) => {
  const alt = `snapshot of ${snapshot.targetTitle} ${snapshot.targetName}`;
  const newSnapshot = {
    imagePath: getStoragePath(snapshot.imagePath),
    alt,
    deviceScaleFactor: snapshot.deviceScaleFactor,
    imageSize: toImageSize(snapshot),
  };

  if (!baseline) {
    return (
      <SnapshotZoomDialog
        baseline={null}
        newSnapshot={newSnapshot}
        diffImages={{ baseline: null, newSnapshot: null }}
      >
        <NewSnapshotPane {...newSnapshot} />
      </SnapshotZoomDialog>
    );
  }

  return (
    <ComparisonView
      baseline={{
        imagePath: getStoragePath(baseline.imagePath),
        alt: `baseline ${alt}`,
        deviceScaleFactor: baseline.deviceScaleFactor,
        imageSize: toImageSize(baseline),
        commitSha: baseline.commitSha,
        commitUrl: baseline.commitUrl,
      }}
      newSnapshot={newSnapshot}
      diffImages={diffImagesOf(diff)}
    />
  );
};
