import { gzipSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { decodeLayout, encodeLayout, LAYOUT_VERSION, layoutPathFor, type Layout } from "../layout";

const LAYOUT: Layout = {
  version: LAYOUT_VERSION,
  width: 10,
  height: 10,
  canvas: 0xffffffff,
  truncated: false,
  boxes: [
    {
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      visible: [0, 0, 10, 10],
      hidden: false,
      parent: -1,
      kind: "element",
      tag: "body",
      role: "",
      label: "",
      text: 0,
      authored: 0,
      paint: 0,
      fill: "none",
      background: 0,
      border: [0, 0, 0, 0],
      ink: 0,
      margin: [0, 0, 0, 0],
      inFlow: true,
      leaf: false,
    },
  ],
};

describe("layout", () => {
  it("should read back a layout it stored", () => {
    expect(decodeLayout(encodeLayout(LAYOUT))).toEqual(LAYOUT);
  });

  it("should not read a layout from another version", () => {
    expect(decodeLayout(gzipSync(JSON.stringify({ ...LAYOUT, version: 4 })))).toBeNull();
  });

  it("should not read a layout with boxes left out", () => {
    expect(decodeLayout(encodeLayout({ ...LAYOUT, truncated: true }))).toBeNull();
  });

  it("should not read bytes that aren't a layout", () => {
    expect(decodeLayout(Buffer.from("not gzip"))).toBeNull();
    expect(decodeLayout(null)).toBeNull();
  });

  it("should store a layout next to its screenshot", () => {
    expect(layoutPathFor("builds/1/snapshots/2-1.png")).toBe(
      "builds/1/snapshots/2-1.layout.json.gz",
    );
  });
});
