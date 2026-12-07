"use client";

import { Typography } from "@ovr/ui/components/typography";
import { cn } from "@ovr/ui/lib/utils";

import { Image } from "@/lib/components/image/Image";

import { DiffOverlay } from "./DiffOverlay";
import type { SnapshotSize } from "./types";
import { useCanvasSize, useRecordImageSize } from "./useCanvasSize";

export type SnapshotFrameImageProps = {
  imagePath: string | null;
  alt: string;
  canvasSize: SnapshotSize | null;
  /** A diff overlay drawn over the image, the same size as it. */
  overlay?: { imagePath: string; visible: boolean } | null;
  className?: string;
};

/**
 * A snapshot on the canvas, with its diff overlay in the same box so the two
 * always line up. The box takes the snapshot's share of the canvas width.
 */
export const SnapshotFrameImage = ({
  imagePath,
  alt,
  canvasSize,
  overlay = null,
  className,
}: SnapshotFrameImageProps) => {
  const imageSize = useCanvasSize([imagePath]);
  const recordImageSize = useRecordImageSize();

  if (!imagePath) {
    return (
      <div className={cn("absolute inset-0 flex items-center justify-center", className)}>
        <Typography variant="caption">no preview</Typography>
      </div>
    );
  }

  const sized = canvasSize !== null && imageSize !== null;

  return (
    <div
      className={cn("absolute top-0 left-0", sized ? undefined : "inset-0", className)}
      style={
        sized
          ? {
              width: `${(imageSize.width / canvasSize.width) * 100}%`,
              aspectRatio: imageSize.width / imageSize.height,
            }
          : undefined
      }
    >
      <Image
        src={imagePath}
        alt={alt}
        draggable={false}
        className="block h-auto w-full max-w-none select-none"
        onLoaded={(image) => void recordImageSize(imagePath, image)}
        errorFallback={
          <div className="absolute inset-0 flex items-center justify-center">
            <Typography variant="caption">failed to load snapshot</Typography>
          </div>
        }
      />
      {overlay ? (
        <DiffOverlay
          imagePath={overlay.imagePath}
          alt={`diff overlay of ${alt}`}
          visible={overlay.visible && sized}
        />
      ) : null}
    </div>
  );
};
