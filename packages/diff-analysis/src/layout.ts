import { gunzipSync, gzipSync } from "node:zlib";

/** How much of a box's own area it paints over what's behind it. */
export type Fill = "none" | "translucent" | "opaque";

/**
 * One box the page laid out when it was captured: an element's border box, or
 * one line of a text node, in CSS pixels of the screenshot.
 */
export type LayoutBox = {
  /** The border box, unclipped and unrounded. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The whole pixels of the box left after clipping, as `[x, y, width, height]`, or null when none show. */
  visible: [number, number, number, number] | null;
  /** Whether the box is laid out but made invisible, with `visibility: hidden` or `collapse`. */
  hidden: boolean;
  /** Index of the box this one sits in, or -1 for the root. */
  parent: number;
  kind: "element" | "text";
  tag: string;
  role: string;
  /** What a reviewer would call it: its accessible label or its own text, shortened. */
  label: string;
  /** Hash of the text a text line belongs to, or of what an image, svg or form control shows, 0 for other elements. */
  text: number;
  /** Hash of an element's class and style attributes, which change when its own styling is edited. */
  authored: number;
  /** Position in the order the page paints its boxes; later boxes paint over earlier ones. */
  paint: number;
  fill: Fill;
  /** The background color as painted, with the box's opacity, as 0xRRGGBBAA, or -1 when an image paints it. */
  background: number;
  /** The width of each visible border side: top, right, bottom, left. */
  border: [number, number, number, number];
  /** How far the box paints past its border box, with shadows, outlines and the like. */
  ink: number;
  /** Its margins, top, right, bottom and left: the room it takes up in its parent past its border box. */
  margin: [number, number, number, number];
  /** Whether the box takes up room in its parent, rather than being positioned absolutely or fixed. */
  inFlow: boolean;
  /** Whether the box's content isn't laid out as boxes, like an image, a form control or an svg. */
  leaf: boolean;
};

/** The format of stored layouts; one from another version isn't read. */
export const LAYOUT_VERSION = 1;

/** The boxes of a captured page, parents before their children. */
export type Layout = {
  version: typeof LAYOUT_VERSION;
  width: number;
  height: number;
  /** The color the page shows where no box paints, as 0xRRGGBBAA. */
  canvas: number;
  /** Whether boxes were left out because the page had too many. */
  truncated: boolean;
  boxes: LayoutBox[];
};

/** Where a screenshot's layout is stored, next to it. */
export const layoutPathFor = (imagePath: string): string =>
  imagePath.replace(/\.png$/, ".layout.json.gz");

export const encodeLayout = (layout: Layout): Buffer => gzipSync(JSON.stringify(layout));

/** Reads a stored layout, or null when it's missing, from another version, or incomplete. */
export const decodeLayout = (bytes: Uint8Array | null): Layout | null => {
  if (!bytes) {
    return null;
  }
  try {
    const layout = JSON.parse(gunzipSync(bytes).toString("utf8")) as Layout;
    return layout.version === LAYOUT_VERSION && !layout.truncated && Array.isArray(layout.boxes)
      ? layout
      : null;
  } catch {
    return null;
  }
};
