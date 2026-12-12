"use client";

import { SnapshotFrameImage } from "./SnapshotFrameImage";
import { SnapshotPaneCanvas } from "./SnapshotPaneCanvas";
import { SnapshotPaneFrame } from "./SnapshotPaneFrame";
import type { CanvasImage } from "./types";
import { useCanvasSize, useIsCanvasSizePending } from "./useCanvasSize";

export type SnapshotPaneImageProps = {
  imagePath: string | null;
  alt: string;
  deviceScaleFactor: number;
  /** Every image the canvas has to fit, so images side by side share a scale. */
  canvasImages?: CanvasImage[];
  /** A diff overlay drawn over the image, the same size as it. */
  overlay?: { imagePath: string; visible: boolean };
  trigger?: React.ReactNode;
};

export const SnapshotPaneImage = ({
  imagePath,
  alt,
  deviceScaleFactor,
  canvasImages = [{ imagePath, deviceScaleFactor }],
  overlay,
  trigger,
}: SnapshotPaneImageProps) => {
  const canvasSize = useCanvasSize(canvasImages);
  const pending = useIsCanvasSizePending(canvasImages);

  return (
    <SnapshotPaneCanvas pending={pending}>
      <SnapshotPaneFrame canvasSize={canvasSize}>
        <SnapshotFrameImage
          imagePath={imagePath}
          alt={alt}
          deviceScaleFactor={deviceScaleFactor}
          canvasSize={canvasSize}
          overlay={overlay}
        />
      </SnapshotPaneFrame>
      {trigger}
    </SnapshotPaneCanvas>
  );
};
