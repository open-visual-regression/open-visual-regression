import { Typography } from "@ovr/ui/components/typography";

import { BaselineCommitLink } from "../../snapshot-pane/BaselineCommitLink";
import { SnapshotPane } from "../../snapshot-pane/SnapshotPane";
import { SnapshotPaneHeader } from "../../snapshot-pane/SnapshotPaneHeader";
import { SnapshotPaneImage } from "../../snapshot-pane/SnapshotPaneImage";
import type { CanvasImage, SnapshotSize } from "../../snapshot-pane/types";
import { SnapshotZoomTrigger } from "../../snapshot-zoom/SnapshotZoomTrigger";

export type BaselineSnapshotPaneProps = {
  imagePath: string | null;
  alt: string;
  deviceScaleFactor: number;
  imageSize: SnapshotSize | null;
  commitSha: string | null;
  commitUrl: string | null;
  canvasImages: CanvasImage[];
  diffImagePath?: string | null;
  showDiff?: boolean;
};

export const BaselineSnapshotPane = ({
  imagePath,
  alt,
  deviceScaleFactor,
  imageSize,
  commitSha,
  commitUrl,
  canvasImages,
  diffImagePath = null,
  showDiff = false,
}: BaselineSnapshotPaneProps) => (
  <SnapshotPane>
    <SnapshotPaneHeader className="gap-2">
      <Typography variant="label">baseline</Typography>
      <BaselineCommitLink commitSha={commitSha} commitUrl={commitUrl} />
    </SnapshotPaneHeader>
    <SnapshotPaneImage
      imagePath={imagePath}
      alt={alt}
      deviceScaleFactor={deviceScaleFactor}
      imageSize={imageSize}
      canvasImages={canvasImages}
      overlay={diffImagePath ? { imagePath: diffImagePath, visible: showDiff } : undefined}
      trigger={<SnapshotZoomTrigger view="baseline" disabled={!imagePath} />}
    />
  </SnapshotPane>
);
