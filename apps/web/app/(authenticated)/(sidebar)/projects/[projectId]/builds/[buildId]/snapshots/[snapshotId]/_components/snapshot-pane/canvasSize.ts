import type { CanvasImage, SnapshotSize } from "./types";

type RecordedImageSize = {
  imageWidth: number | null;
  imageHeight: number | null;
};

export const toImageSize = ({ imageWidth, imageHeight }: RecordedImageSize): SnapshotSize | null =>
  imageWidth !== null && imageHeight !== null ? { width: imageWidth, height: imageHeight } : null;

export const toCssSize = ({ imageSize, deviceScaleFactor }: CanvasImage): SnapshotSize | null =>
  imageSize
    ? { width: imageSize.width / deviceScaleFactor, height: imageSize.height / deviceScaleFactor }
    : null;

export const getCanvasSize = (images: CanvasImage[]): SnapshotSize | null => {
  const sizes = images.flatMap((image) => {
    const size = toCssSize(image);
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
