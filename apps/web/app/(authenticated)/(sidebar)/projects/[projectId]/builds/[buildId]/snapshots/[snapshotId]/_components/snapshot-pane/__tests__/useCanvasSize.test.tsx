import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { describe, expect, it, renderHook } from "@/test-utils";

import type { CanvasImage } from "../types";
import { useCanvasSize } from "../useCanvasSize";

const renderCanvasSize = (
  images: CanvasImage[],
  naturalSizes: Record<string, { width: number; height: number }>,
) => {
  const queryClient = new QueryClient();
  for (const [imagePath, size] of Object.entries(naturalSizes)) {
    queryClient.setQueryData(["image-size", imagePath], size);
  }

  return renderHook(() => useCanvasSize(images), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
};

describe("useCanvasSize", () => {
  it("should size the canvas to an image's pixels at a device scale factor of 1", () => {
    const { result } = renderCanvasSize([{ imagePath: "a.png", deviceScaleFactor: 1 }], {
      "a.png": { width: 1280, height: 800 },
    });

    expect(result.current).toEqual({ width: 1280, height: 800 });
  });

  it("should size the canvas to an image's CSS pixels at a higher device scale factor", () => {
    const { result } = renderCanvasSize([{ imagePath: "a.png", deviceScaleFactor: 2 }], {
      "a.png": { width: 2560, height: 1600 },
    });

    expect(result.current).toEqual({ width: 1280, height: 800 });
  });

  it("should fit a 1x baseline and a 2x snapshot of the same page in the same canvas", () => {
    const { result } = renderCanvasSize(
      [
        { imagePath: "baseline.png", deviceScaleFactor: 1 },
        { imagePath: "new.png", deviceScaleFactor: 2 },
      ],
      {
        "baseline.png": { width: 1280, height: 800 },
        "new.png": { width: 2560, height: 1700 },
      },
    );

    expect(result.current).toEqual({ width: 1280, height: 850 });
  });

  it("should read each image at its own scale when two share a file", () => {
    const { result } = renderCanvasSize(
      [
        { imagePath: "a.png", deviceScaleFactor: 2 },
        { imagePath: "a.png", deviceScaleFactor: 1 },
      ],
      { "a.png": { width: 2560, height: 1600 } },
    );

    expect(result.current).toEqual({ width: 2560, height: 1600 });
  });

  it("should leave out an image that has no path", () => {
    const { result } = renderCanvasSize(
      [
        { imagePath: null, deviceScaleFactor: 1 },
        { imagePath: "new.png", deviceScaleFactor: 2 },
      ],
      { "new.png": { width: 750, height: 1334 } },
    );

    expect(result.current).toEqual({ width: 375, height: 667 });
  });
});
