import sharp from "sharp";

import { dbClient } from "@ovr/db/client";
import { storage } from "@ovr/storage";

const IMAGE_HEADER_BYTES = 64;

type SnapshotImage = {
  id: string;
  imagePath: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
};

type SnapshotImageSize = { imageWidth: number | null; imageHeight: number | null };

/**
 * A snapshot's image size in pixels. Snapshots captured before sizes were recorded have theirs
 * read from the image's header, which is saved for next time.
 */
export const getSnapshotImageSize = async ({
  id,
  imagePath,
  imageWidth,
  imageHeight,
}: SnapshotImage): Promise<SnapshotImageSize> => {
  if (!imagePath) {
    return { imageWidth: null, imageHeight: null };
  }

  if (imageWidth !== null && imageHeight !== null) {
    return { imageWidth, imageHeight };
  }

  const header = await storage.getFileStart(imagePath, IMAGE_HEADER_BYTES);
  if (!header) {
    return { imageWidth: null, imageHeight: null };
  }

  const { width, height } = await sharp(header).metadata();
  await dbClient.snapshots.setImageSize(id, { imageWidth: width, imageHeight: height });

  return { imageWidth: width, imageHeight: height };
};
