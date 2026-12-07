"use client";

import { useState } from "react";

import { cn } from "@ovr/ui/lib/utils";

export type DiffOverlayProps = {
  imagePath: string;
  alt: string;
  visible: boolean;
};

/**
 * A diff overlay, laid over its snapshot inside the snapshot's own box. An
 * overlay is always the same size as its snapshot, so it fills the box's width
 * and keeps its own aspect ratio, and lines up with the snapshot whatever size
 * the box is drawn at. It shows nothing if it fails to load, leaving the
 * snapshot as it is.
 */
export const DiffOverlay = ({ imagePath, alt, visible }: DiffOverlayProps) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return null;
  }

  return (
    <img
      src={imagePath}
      alt={alt}
      draggable={false}
      onError={() => setFailed(true)}
      className={cn(
        "pointer-events-none absolute top-0 left-0 block h-auto w-full max-w-none select-none",
        !visible && "invisible",
      )}
    />
  );
};
