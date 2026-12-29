import type { SnapshotDisplayStatus } from "@ovr/api/contracts/builds";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";
import { Typography } from "@ovr/ui/components/typography";

import { getStoragePath } from "@/lib/utils/storage";

import { toImageSize } from "../snapshot-pane/canvasSize";
import { SnapshotPane } from "../snapshot-pane/SnapshotPane";
import { SnapshotPaneImage } from "../snapshot-pane/SnapshotPaneImage";
import { SnapshotZoomDialog } from "../snapshot-zoom/SnapshotZoomDialog";
import { SnapshotZoomTrigger } from "../snapshot-zoom/SnapshotZoomTrigger";

const MISSING_IMAGE_MESSAGES: Partial<Record<SnapshotDisplayStatus, string>> = {
  queued: "being retaken",
  processing: "being retaken",
  canceled: "canceled",
  skipped: "skipped",
};

export type SnapshotImageSectionProps = {
  snapshot: SnapshotSchema;
};

export const SnapshotImageSection = ({ snapshot }: SnapshotImageSectionProps) => {
  const name = `${snapshot.targetTitle} ${snapshot.targetName}`;
  const image = {
    imagePath: getStoragePath(snapshot.imagePath),
    alt: `snapshot of ${name}`,
    deviceScaleFactor: snapshot.deviceScaleFactor,
    imageSize: toImageSize(snapshot),
  };

  return (
    <SnapshotZoomDialog
      title={
        <Typography className="block max-w-60 truncate sm:max-w-md lg:max-w-2xl">{name}</Typography>
      }
      baseline={null}
      newSnapshot={image}
      diffImages={{ baseline: null, newSnapshot: null }}
    >
      <SnapshotPane>
        <SnapshotPaneImage
          {...image}
          missingMessage={MISSING_IMAGE_MESSAGES[snapshot.status]}
          trigger={
            <SnapshotZoomTrigger
              view="new"
              aria-label="zoom snapshot"
              disabled={!snapshot.imagePath}
            />
          }
        />
      </SnapshotPane>
    </SnapshotZoomDialog>
  );
};
