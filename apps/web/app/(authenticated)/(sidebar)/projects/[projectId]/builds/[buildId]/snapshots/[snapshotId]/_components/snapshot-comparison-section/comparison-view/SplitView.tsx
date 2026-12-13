import type {
  BaselineSnapshotPaneData,
  DiffImages,
  SnapshotPaneData,
} from "../../snapshot-pane/types";
import { BaselineSnapshotPane } from "./BaselineSnapshotPane";
import { NewSnapshotPane } from "./NewSnapshotPane";

export type SplitViewProps = {
  baseline: BaselineSnapshotPaneData;
  newSnapshot: SnapshotPaneData;
  diffImages: DiffImages;
  showDiff: boolean;
};

export const SplitView = ({ baseline, newSnapshot, diffImages, showDiff }: SplitViewProps) => {
  const canvasImages = [baseline, newSnapshot];

  return (
    <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
      <BaselineSnapshotPane
        {...baseline}
        canvasImages={canvasImages}
        diffImagePath={diffImages.baseline}
        showDiff={showDiff}
      />
      <NewSnapshotPane
        {...newSnapshot}
        canvasImages={canvasImages}
        diffImagePath={diffImages.newSnapshot}
        showDiff={showDiff}
      />
    </div>
  );
};
