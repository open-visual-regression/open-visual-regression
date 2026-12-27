import type { SnapshotDbSchema } from "@ovr/db/repository/snapshots";

type SnapshotMedia = { mediaType: "image" } | { mediaType: "video"; videoPath: string | null };

export const getSnapshotMedia = ({
  mediaType,
  videoPath,
}: Pick<SnapshotDbSchema, "mediaType" | "videoPath">): SnapshotMedia =>
  mediaType === "video" ? { mediaType, videoPath } : { mediaType };
