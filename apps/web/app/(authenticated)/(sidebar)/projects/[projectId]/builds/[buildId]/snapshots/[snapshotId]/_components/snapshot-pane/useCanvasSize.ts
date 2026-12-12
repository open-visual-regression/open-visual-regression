"use client";

import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import type { CanvasImage, SnapshotSize } from "./types";

const imageSizeKey = (imagePath: string) => ["image-size", imagePath] as const;

const loadImageSize = (imagePath: string) =>
  new Promise<SnapshotSize>((resolve, reject) => {
    const image = new window.Image();
    image.addEventListener("load", () =>
      resolve({ width: image.naturalWidth, height: image.naturalHeight }),
    );
    image.addEventListener("error", reject);
    image.src = imagePath;
  });

const loadedImages = (images: CanvasImage[]) =>
  images.filter((image): image is CanvasImage & { imagePath: string } => image.imagePath !== null);

const imageSizeQueries = (images: CanvasImage[]) =>
  loadedImages(images).map(({ imagePath }) => ({
    queryKey: imageSizeKey(imagePath),
    queryFn: () => loadImageSize(imagePath),
    staleTime: Infinity,
    retry: false,
  }));

/**
 * The size of a canvas that fits every image, in CSS pixels: an image captured at a device scale
 * factor of 2 takes up half its pixel size, so it shows sharper rather than larger.
 */
export const useCanvasSize = (images: CanvasImage[]) =>
  useQueries({
    queries: imageSizeQueries(images),
    combine: (results): SnapshotSize | null => {
      const loaded = loadedImages(images);
      const sizes = results.flatMap(({ data }, index) =>
        data
          ? [
              {
                width: data.width / loaded[index]!.deviceScaleFactor,
                height: data.height / loaded[index]!.deviceScaleFactor,
              },
            ]
          : [],
      );

      if (sizes.length === 0 || results.some(({ isPending }) => isPending)) {
        return null;
      }

      return {
        width: Math.max(...sizes.map(({ width }) => width)),
        height: Math.max(...sizes.map(({ height }) => height)),
      };
    },
  });

/** Caches an image's size as read from the element showing it, replacing the off-screen measurement. */
export const useRecordImageSize = () => {
  const queryClient = useQueryClient();

  return useCallback(
    async (imagePath: string, image: HTMLImageElement) => {
      if (image.naturalWidth === 0 || image.naturalHeight === 0) {
        return;
      }

      const queryKey = imageSizeKey(imagePath);
      const size = { width: image.naturalWidth, height: image.naturalHeight };
      const cached = queryClient.getQueryData<SnapshotSize>(queryKey);

      if (cached?.width === size.width && cached?.height === size.height) {
        return;
      }

      // An off-screen load still in flight would overwrite this size when it settles.
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, size);
    },
    [queryClient],
  );
};

/**
 * Whether any of the images is still loading, so the canvas size isn't known yet.
 * False once every image has loaded or failed, and when there are no images at all.
 */
export const useIsCanvasSizePending = (images: CanvasImage[]) =>
  useQueries({
    queries: imageSizeQueries(images),
    combine: (results) => results.some(({ isPending }) => isPending),
  });
