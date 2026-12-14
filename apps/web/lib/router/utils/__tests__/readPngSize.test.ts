import sharp, { type Sharp } from "sharp";

import { describe, expect, it } from "@/test-utils";

import { readPngSize } from "../snapshotImageSize";

const createPng = (image: Sharp) => image.png().toBuffer();

const blank = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 4, background: "#ffffff" } });

describe("readPngSize", () => {
  it("should read the size of a PNG", async () => {
    const png = await createPng(blank(750, 1334));

    expect(readPngSize(png.subarray(0, 24))).toEqual({ width: 750, height: 1334 });
  });

  it("should read the size of a PNG with a color profile before its pixels", async () => {
    const png = await createPng(blank(1280, 995).withIccProfile("srgb"));

    expect(readPngSize(png.subarray(0, 24))).toEqual({ width: 1280, height: 995 });
  });

  it("should return null for a file too short to hold a size", async () => {
    const png = await createPng(blank(10, 10));

    expect(readPngSize(png.subarray(0, 20))).toBeNull();
  });

  it("should return null for an image that isn't a PNG", async () => {
    const jpeg = await blank(10, 10).jpeg().toBuffer();

    expect(readPngSize(jpeg.subarray(0, 24))).toBeNull();
  });
});
