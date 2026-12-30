"use client";

import { useHotkey } from "@tanstack/react-hotkeys";
import { useState } from "react";
import { TransformWrapper } from "react-zoom-pan-pinch";

import { Dialog, DialogContent } from "@ovr/ui/components/dialog";
import { Typography } from "@ovr/ui/components/typography";

import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import { TOGGLE_SNAPSHOT_HOTKEY } from "../hotkeys";
import { hasDiffImages } from "../snapshot-pane/diffImages";
import type {
  BaselineSnapshotPaneData,
  DiffImages,
  SnapshotPaneData,
} from "../snapshot-pane/types";
import { useSnapshotZoom } from "./snapshot-zoom";
import { SnapshotZoomShortcuts } from "./SnapshotZoomShortcuts";
import { SnapshotZoomToolbar } from "./SnapshotZoomToolbar";
import { SnapshotZoomViewport } from "./SnapshotZoomViewport";

const WHEEL_ZOOM_STEP = 0.002;

export type SnapshotZoomDialogProps = {
  title?: React.ReactNode;
  baseline: BaselineSnapshotPaneData | null;
  newSnapshot: SnapshotPaneData;
  diffImages: DiffImages;
  children: React.ReactNode;
};

export const SnapshotZoomDialog = ({
  title,
  baseline,
  newSnapshot,
  diffImages,
  children,
}: SnapshotZoomDialogProps) => {
  const { showDiff, setShowDiff } = useSnapshotPreferences();
  const { open, setOpen, view, setView } = useSnapshotZoom();
  const [scale, setScale] = useState(1);
  const hasDiff = hasDiffImages(diffImages);

  useHotkey(TOGGLE_SNAPSHOT_HOTKEY, () => setView(view === "baseline" ? "new" : "baseline"), {
    enabled: open && baseline !== null,
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children}
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-dvh w-screen max-w-none rounded-none sm:top-4 sm:left-4 sm:h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:rounded-xl translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <TransformWrapper
          minScale={0.05}
          maxScale={16}
          limitToBounds={false}
          centerOnInit
          wheel={{ step: WHEEL_ZOOM_STEP * scale }}
          onTransform={(_, state) => setScale(state.scale)}
        >
          <SnapshotZoomToolbar
            title={title ?? <Typography variant="label">{view}</Typography>}
            view={view}
            onViewChange={setView}
            baseline={baseline}
            hasDiff={hasDiff}
            viewHasDiff={
              (view === "baseline" ? diffImages.baseline : diffImages.newSnapshot) !== null
            }
            showDiff={showDiff}
            onShowDiffChange={setShowDiff}
          />
          <div className="min-h-0 flex-1 overflow-hidden bg-ovr-inset">
            <SnapshotZoomViewport
              view={view}
              baseline={baseline}
              newSnapshot={newSnapshot}
              diffImages={diffImages}
              showDiff={showDiff}
            />
          </div>
          <SnapshotZoomShortcuts canToggleSnapshot={baseline !== null} hasDiff={hasDiff} />
        </TransformWrapper>
      </DialogContent>
    </Dialog>
  );
};
