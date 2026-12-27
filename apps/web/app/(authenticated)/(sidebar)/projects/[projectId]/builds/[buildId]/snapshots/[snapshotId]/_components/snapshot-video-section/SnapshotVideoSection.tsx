import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { getStoragePath } from "@/lib/utils/storage";

import { SnapshotPane } from "../snapshot-pane/SnapshotPane";
import { SnapshotPaneCanvas } from "../snapshot-pane/SnapshotPaneCanvas";
import { VideoPlayer } from "./VideoPlayer";

type VideoSnapshot = Extract<SnapshotSchema, { mediaType: "video" }>;

export type SnapshotVideoSectionProps = {
  snapshot: VideoSnapshot;
};

export const SnapshotVideoSection = ({ snapshot }: SnapshotVideoSectionProps) => (
  <SnapshotPane>
    <SnapshotPaneCanvas className="min-h-0">
      <VideoPlayer
        videoPath={getStoragePath(snapshot.videoPath)}
        posterPath={getStoragePath(snapshot.imagePath)}
        label={`video of ${snapshot.targetTitle} ${snapshot.targetName}`}
      />
    </SnapshotPaneCanvas>
  </SnapshotPane>
);
