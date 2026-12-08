"use client";

import { useState } from "react";

import { cn } from "@ovr/ui/lib/utils";

export type DiffOverlayProps = {
  imagePath: string;
  alt: string;
  visible: boolean;
};

/** A diff overlay filling its snapshot's box, which it matches in size. Hidden if it fails to load. */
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
