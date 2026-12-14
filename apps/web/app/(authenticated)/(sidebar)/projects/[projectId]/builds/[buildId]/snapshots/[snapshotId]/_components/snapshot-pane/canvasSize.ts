import type { CanvasImage, SnapshotSize } from "./types";

/** An image's size in pixels from its recorded width and height, or null if either is missing. */
export const imageSizeOf = ({
  imageWidth,
  imageHeight,
}: {
  imageWidth: number | null;
  imageHeight: number | null;
}): SnapshotSize | null =>
  imageWidth !== null && imageHeight !== null ? { width: imageWidth, height: imageHeight } : null;

/** An image's size in CSS pixels, or null if its size isn't known. */
export const cssSizeOf = ({ imageSize, deviceScaleFactor }: CanvasImage): SnapshotSize | null =>
  imageSize
    ? { width: imageSize.width / deviceScaleFactor, height: imageSize.height / deviceScaleFactor }
    : null;

/** The size of a canvas that fits every image, in CSS pixels. */
export const canvasSizeOf = (images: CanvasImage[]): SnapshotSize | null => {
  const sizes = images.flatMap((image) => {
    const size = cssSizeOf(image);
    return size ? [size] : [];
  });

  if (sizes.length === 0) {
    return null;
  }

  return {
    width: Math.max(...sizes.map(({ width }) => width)),
    height: Math.max(...sizes.map(({ height }) => height)),
  };
};
