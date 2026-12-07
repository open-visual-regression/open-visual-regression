"use client";

import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import type { SnapshotSize } from "./types";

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

const imageSizeQueries = (imagePaths: (string | null)[]) =>
  imagePaths
    .filter((imagePath) => imagePath !== null)
    .map((imagePath) => ({
      queryKey: imageSizeKey(imagePath),
      queryFn: () => loadImageSize(imagePath),
      staleTime: Infinity,
      retry: false,
    }));

export const useCanvasSize = (imagePaths: (string | null)[]) =>
  useQueries({
    queries: imageSizeQueries(imagePaths),
    combine: (results): SnapshotSize | null => {
      const sizes = results.flatMap(({ data }) => (data ? [data] : []));

      if (sizes.length === 0 || results.some(({ isPending }) => isPending)) {
        return null;
      }

      return {
        width: Math.max(...sizes.map(({ width }) => width)),
        height: Math.max(...sizes.map(({ height }) => height)),
      };
    },
  });

/**
 * Records an image's size as read from the element showing it. The sizes above
 * come from loading each image a second time, off screen, and are cached for the
 * session, so a wrong reading would otherwise stick until a reload. The image
 * on screen is what everything is laid out around, so its size wins.
 */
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
export const useIsCanvasSizePending = (imagePaths: (string | null)[]) =>
  useQueries({
    queries: imageSizeQueries(imagePaths),
    combine: (results) => results.some(({ isPending }) => isPending),
  });
