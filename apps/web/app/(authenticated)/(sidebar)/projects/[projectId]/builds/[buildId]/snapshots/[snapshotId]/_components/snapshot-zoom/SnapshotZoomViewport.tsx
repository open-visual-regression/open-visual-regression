"use client";

import { useEffect, useEffectEvent } from "react";
import { TransformComponent, useControls } from "react-zoom-pan-pinch";

import { cn } from "@ovr/ui/lib/utils";

import { getCanvasSize } from "../snapshot-pane/canvasSize";
import { SnapshotFrameImage } from "../snapshot-pane/SnapshotFrameImage";
import type {
  BaselineSnapshotPaneData,
  DiffImages,
  SnapshotPaneData,
} from "../snapshot-pane/types";
import type { SnapshotZoomView } from "./snapshot-zoom";

export type SnapshotZoomViewportProps = {
  view: SnapshotZoomView;
  baseline: BaselineSnapshotPaneData | null;
  newSnapshot: SnapshotPaneData;
  diffImages: DiffImages;
  showDiff: boolean;
};

export const SnapshotZoomViewport = ({
  view,
  baseline,
  newSnapshot,
  diffImages,
  showDiff,
}: SnapshotZoomViewportProps) => {
  const { fitToView } = useControls();
  const canvasSize = getCanvasSize(baseline ? [baseline, newSnapshot] : [newSnapshot]);

  const isReady = canvasSize !== null;

  const fitOnReady = useEffectEvent(() => fitToView({ maxScale: 1, animationTime: 0 }));

  useEffect(() => {
    if (isReady) {
      void fitOnReady();
    }
  }, [isReady]);

  return (
    <TransformComponent
      wrapperClass="h-full! w-full! cursor-grab active:cursor-grabbing"
      contentClass="bg-pixel-grid"
    >
      <div
        className="relative"
        style={canvasSize ? { width: canvasSize.width, height: canvasSize.height } : undefined}
      >
        {baseline ? (
          <SnapshotFrameImage
            imagePath={baseline.imagePath}
            alt={baseline.alt}
            deviceScaleFactor={baseline.deviceScaleFactor}
            imageSize={baseline.imageSize}
            canvasSize={canvasSize}
            overlay={
              diffImages.baseline
                ? { imagePath: diffImages.baseline, visible: view === "baseline" && showDiff }
                : null
            }
            className={cn(view !== "baseline" && "invisible")}
          />
        ) : null}
        <SnapshotFrameImage
          imagePath={newSnapshot.imagePath}
          alt={newSnapshot.alt}
          deviceScaleFactor={newSnapshot.deviceScaleFactor}
          imageSize={newSnapshot.imageSize}
          canvasSize={canvasSize}
          overlay={
            diffImages.newSnapshot
              ? { imagePath: diffImages.newSnapshot, visible: view === "new" && showDiff }
              : null
          }
          className={cn(view !== "new" && "invisible")}
        />
      </div>
    </TransformComponent>
  );
};
