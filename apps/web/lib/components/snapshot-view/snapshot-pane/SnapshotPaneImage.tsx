"use client";

import { getCanvasSize } from "./canvasSize";
import { SnapshotFrameImage } from "./SnapshotFrameImage";
import { SnapshotPaneCanvas } from "./SnapshotPaneCanvas";
import { SnapshotPaneFrame } from "./SnapshotPaneFrame";
import type { CanvasImage, SnapshotSize } from "./types";

export type SnapshotPaneImageProps = {
  imagePath: string | null;
  alt: string;
  deviceScaleFactor: number;
  imageSize: SnapshotSize | null;
  canvasImages?: CanvasImage[];
  /** A diff overlay drawn over the image, the same size as it. */
  overlay?: { imagePath: string; visible: boolean };
  missingMessage?: string;
  trigger?: React.ReactNode;
};

export const SnapshotPaneImage = ({
  imagePath,
  alt,
  deviceScaleFactor,
  imageSize,
  canvasImages = [{ imageSize, deviceScaleFactor }],
  overlay,
  missingMessage,
  trigger,
}: SnapshotPaneImageProps) => {
  const canvasSize = getCanvasSize(canvasImages);

  return (
    <SnapshotPaneCanvas>
      <SnapshotPaneFrame canvasSize={canvasSize}>
        <SnapshotFrameImage
          imagePath={imagePath}
          alt={alt}
          deviceScaleFactor={deviceScaleFactor}
          imageSize={imageSize}
          canvasSize={canvasSize}
          overlay={overlay}
          missingMessage={missingMessage}
        />
      </SnapshotPaneFrame>
      {trigger}
    </SnapshotPaneCanvas>
  );
};
