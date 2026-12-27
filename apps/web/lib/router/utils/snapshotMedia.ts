import type { SnapshotDbSchema } from "@ovr/db/repository/snapshots";

type SnapshotMedia =
  | { mediaType: "image" }
  | { mediaType: "video"; videoPath: string | null; tracePath: string | null };

export const getSnapshotMedia = ({
  mediaType,
  videoPath,
  tracePath,
}: Pick<SnapshotDbSchema, "mediaType" | "videoPath" | "tracePath">): SnapshotMedia =>
  mediaType === "video" ? { mediaType, videoPath, tracePath } : { mediaType };
