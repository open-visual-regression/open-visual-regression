import { dbClient } from "@ovr/db/client";
import { createLogger } from "@ovr/logger";
import { storage } from "@ovr/storage";

const logger = createLogger("snapshot-image-size");

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// A PNG must start with its IHDR chunk, so its size is always in the first 24 bytes:
// the signature (8), the chunk's length and type (8), then the width and height (4 each).
const IMAGE_HEADER_BYTES = 24;

type SnapshotImage = {
  id: string;
  imagePath: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
};

type SnapshotImageSize = { imageWidth: number | null; imageHeight: number | null };

const NO_SIZE: SnapshotImageSize = { imageWidth: null, imageHeight: null };

/**
 * Reads a PNG's pixel size from the start of the file. Decoders like sharp read
 * every chunk before the pixel data, such as a color profile, so they can't read
 * the size from a few bytes when the image has one.
 */
export const readPngSize = (header: Buffer): { width: number; height: number } | null => {
  if (
    header.length < IMAGE_HEADER_BYTES ||
    !header.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE) ||
    header.toString("ascii", 12, 16) !== "IHDR"
  ) {
    return null;
  }

  return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
};

export const getSnapshotImageSize = async ({
  id,
  imagePath,
  imageWidth,
  imageHeight,
}: SnapshotImage): Promise<SnapshotImageSize> => {
  if (!imagePath) {
    return NO_SIZE;
  }

  if (imageWidth !== null && imageHeight !== null) {
    return { imageWidth, imageHeight };
  }

  const header = await storage.getFileStart(imagePath, IMAGE_HEADER_BYTES);
  if (!header) {
    return NO_SIZE;
  }

  const size = readPngSize(header);
  if (!size) {
    logger.warn(
      { snapshotId: id, imagePath },
      "snapshot image isn't a PNG, so its size is unknown",
    );
    return NO_SIZE;
  }

  await dbClient.snapshots.setImageSize(id, { imageWidth: size.width, imageHeight: size.height });

  return { imageWidth: size.width, imageHeight: size.height };
};
