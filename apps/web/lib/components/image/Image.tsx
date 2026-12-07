"use client";

import { useState } from "react";

import { Skeleton } from "@ovr/ui/components/skeleton";
import { cn } from "@ovr/ui/lib/utils";

export type ImageProps = React.ComponentProps<"img"> & {
  errorFallback: React.ReactNode;
  /**
   * Called with the element once its image has loaded, including an image that
   * finished loading before React attached `onLoad`, which never fires for it.
   */
  onLoaded?: (image: HTMLImageElement) => void;
};

export const Image = ({
  errorFallback,
  className,
  onLoad,
  onLoaded,
  onError,
  ...props
}: ImageProps) => {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");

  if (status === "error") {
    return <>{errorFallback}</>;
  }

  return (
    <>
      <img
        {...props}
        ref={(img) => {
          if (img?.complete) {
            setStatus(img.naturalWidth > 0 ? "loaded" : "error");
            if (img.naturalWidth > 0) {
              onLoaded?.(img);
            }
          }
        }}
        className={cn(className, status === "loading" && "invisible")}
        onLoad={(event) => {
          setStatus("loaded");
          onLoad?.(event);
          onLoaded?.(event.currentTarget);
        }}
        onError={(event) => {
          setStatus("error");
          onError?.(event);
        }}
      />
      {status === "loading" && <Skeleton className="absolute inset-0" />}
    </>
  );
};
