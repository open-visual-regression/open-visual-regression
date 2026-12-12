import { Typography } from "@ovr/ui/components/typography";

import { SnapshotPane } from "../../snapshot-pane/SnapshotPane";
import { SnapshotPaneHeader } from "../../snapshot-pane/SnapshotPaneHeader";
import { SnapshotPaneImage } from "../../snapshot-pane/SnapshotPaneImage";
import type { CanvasImage } from "../../snapshot-pane/types";
import { SnapshotZoomTrigger } from "../../snapshot-zoom/SnapshotZoomTrigger";

export type NewSnapshotPaneProps = {
  imagePath: string | null;
  alt: string;
  deviceScaleFactor: number;
  canvasImages?: CanvasImage[];
  diffImagePath?: string | null;
  showDiff?: boolean;
};

export const NewSnapshotPane = ({
  imagePath,
  alt,
  deviceScaleFactor,
  canvasImages,
  diffImagePath = null,
  showDiff = false,
}: NewSnapshotPaneProps) => (
  <SnapshotPane>
    <SnapshotPaneHeader className="gap-2">
      <Typography variant="label">new</Typography>
    </SnapshotPaneHeader>
    <SnapshotPaneImage
      imagePath={imagePath}
      alt={alt}
      deviceScaleFactor={deviceScaleFactor}
      canvasImages={canvasImages}
      overlay={diffImagePath ? { imagePath: diffImagePath, visible: showDiff } : undefined}
      trigger={<SnapshotZoomTrigger view="new" disabled={!imagePath} />}
    />
  </SnapshotPane>
);
