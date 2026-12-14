import { describe, expect, it } from "@/test-utils";

import { canvasSizeOf, imageSizeOf } from "../canvasSize";

describe("canvasSizeOf", () => {
  it("should size the canvas to an image's pixels at a device scale factor of 1", () => {
    expect(
      canvasSizeOf([{ imageSize: { width: 1280, height: 800 }, deviceScaleFactor: 1 }]),
    ).toEqual({ width: 1280, height: 800 });
  });

  it("should size the canvas to an image's CSS pixels at a higher device scale factor", () => {
    expect(
      canvasSizeOf([{ imageSize: { width: 2560, height: 1600 }, deviceScaleFactor: 2 }]),
    ).toEqual({ width: 1280, height: 800 });
  });

  it("should fit a 1x baseline and a 2x snapshot of the same page in the same canvas", () => {
    expect(
      canvasSizeOf([
        { imageSize: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
        { imageSize: { width: 2560, height: 1700 }, deviceScaleFactor: 2 },
      ]),
    ).toEqual({ width: 1280, height: 850 });
  });

  it("should leave out an image whose size isn't known", () => {
    expect(
      canvasSizeOf([
        { imageSize: null, deviceScaleFactor: 1 },
        { imageSize: { width: 750, height: 1334 }, deviceScaleFactor: 2 },
      ]),
    ).toEqual({ width: 375, height: 667 });
  });

  it("should return null when no image's size is known", () => {
    expect(canvasSizeOf([{ imageSize: null, deviceScaleFactor: 1 }])).toBeNull();
  });
});

describe("imageSizeOf", () => {
  it("should return the recorded width and height", () => {
    expect(imageSizeOf({ imageWidth: 1280, imageHeight: 800 })).toEqual({
      width: 1280,
      height: 800,
    });
  });

  it("should return null when the size wasn't recorded", () => {
    expect(imageSizeOf({ imageWidth: null, imageHeight: null })).toBeNull();
  });
});
