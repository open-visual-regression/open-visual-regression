import { describe, expect, it } from "vitest";

import { elementDiff, type Mark } from "../elements/elementDiff";
import type { RgbaImage } from "../image";
import { LAYOUT_VERSION, type Fill, type Layout, type LayoutBox } from "../layout";

type Color = [number, number, number, number];

const WHITE: Color = [255, 255, 255, 255];
const INK: Color = [30, 30, 30, 255];
const BLUE: Color = [37, 99, 235, 255];
const RED: Color = [220, 38, 38, 255];
const BACKDROP: Color = [0, 0, 0, 128];

type Spec = {
  x: number;
  y: number;
  width: number;
  height: number;
  color?: Color;
  fill?: Fill;
  label?: string;
  authored?: number;
  border?: number;
  inFlow?: boolean;
  hidden?: boolean;
  tag?: string;
  leaf?: boolean;
  children?: Spec[];
};

type Scene = { image: RgbaImage; layout: Layout };

const WIDTH = 120;
const HEIGHT = 60;

const pack = ([red, green, blue, alpha]: Color) =>
  ((red << 24) | (green << 16) | (blue << 8) | alpha) >>> 0;

const flatten = (specs: Spec[], parent: number, found: [Spec, number][]): [Spec, number][] =>
  specs.reduce((all, spec) => {
    const index = all.length;
    return flatten(spec.children ?? [], index, [...all, [spec, parent]]);
  }, found);

/** Draws boxes in order, each over the ones before it, and records their layout. */
const scene = (specs: Spec[]): Scene => {
  const boxes = flatten(specs, -1, []);
  const data = new Uint8Array(WIDTH * HEIGHT * 4).fill(255);
  boxes.forEach(([{ x, y, width, height, color = INK, fill = "opaque", border = 0, hidden }]) => {
    if (hidden) {
      return;
    }
    for (let row = y; row < y + height; row++) {
      for (let column = x; column < x + width; column++) {
        const ring =
          row < y + border ||
          row >= y + height - border ||
          column < x + border ||
          column >= x + width - border;
        const fillAlpha = fill === "none" ? 0 : color[3] / 255;
        const alpha = ring ? 1 : fillAlpha;
        const index = (row * WIDTH + column) * 4;
        [0, 1, 2].forEach((channel) => {
          data[index + channel] = Math.round(
            data[index + channel]! * (1 - alpha) + color[channel]! * alpha,
          );
        });
      }
    }
  });
  const root: LayoutBox = {
    x: 0,
    y: 0,
    width: WIDTH,
    height: HEIGHT,
    visible: [0, 0, WIDTH, HEIGHT],
    parent: -1,
    kind: "element",
    tag: "body",
    role: "",
    label: "",
    text: 0,
    authored: 0,
    paint: 0,
    fill: "opaque",
    background: pack(WHITE),
    border: [0, 0, 0, 0],
    ink: 0,
    margin: [0, 0, 0, 0],
    inFlow: true,
    leaf: false,
    hidden: false,
  };
  return {
    image: { width: WIDTH, height: HEIGHT, data },
    layout: {
      version: LAYOUT_VERSION,
      width: WIDTH,
      height: HEIGHT,
      canvas: pack(WHITE),
      truncated: false,
      boxes: [
        root,
        ...boxes.map(
          ([spec, parent], index): LayoutBox => ({
            ...root,
            x: spec.x,
            y: spec.y,
            width: spec.width,
            height: spec.height,
            visible: spec.hidden ? null : [spec.x, spec.y, spec.width, spec.height],
            hidden: spec.hidden ?? false,
            parent: parent < 0 ? 0 : parent + 1,
            tag: spec.tag ?? "div",
            leaf: spec.leaf ?? false,
            label: spec.label ?? "",
            authored: spec.authored ?? 0,
            paint: index + 1,
            fill: spec.fill ?? "opaque",
            border: [spec.border ?? 0, spec.border ?? 0, spec.border ?? 0, spec.border ?? 0],
            background: pack(spec.color ?? INK),
            inFlow: spec.inFlow ?? true,
          }),
        ),
      ],
    },
  };
};

const diff = (before: Spec[], after: Spec[]) => {
  const baseline = scene(before);
  const current = scene(after);
  return elementDiff(baseline.image, current.image, baseline.layout, current.layout)!;
};

const boxesOf = (marks: Mark[]) =>
  marks.map(({ x, y, width, height, reason }) => ({ x, y, width, height, reason }));

const box = (x: number, width = 10, extra: Partial<Spec> = {}): Spec => ({
  x,
  y: 20,
  width,
  height: 10,
  ...extra,
});

describe("elementDiff", () => {
  describe("an iframe", () => {
    const frame = (color: Color, leaf: boolean): Spec => ({
      x: 5,
      y: 5,
      width: 110,
      height: 50,
      color: WHITE,
      tag: "iframe",
      leaf,
      children: leaf
        ? []
        : [
            { x: 10, y: 10, width: 40, height: 10, label: "title" },
            { x: 10, y: 30, width: 20, height: 10, color, label: "button" },
          ],
    });
    const frameImage = (color: Color): Spec[] => [
      { x: 5, y: 5, width: 110, height: 50, color: WHITE, fill: "none" },
      { x: 10, y: 10, width: 40, height: 10 },
      { x: 10, y: 30, width: 20, height: 10, color },
    ];
    /** The same screenshots, with the layout of an iframe whose document was or wasn't measured. */
    const diffFrame = (leaf: boolean) => {
      const [before, after] = [BLUE, RED].map((color) => ({
        image: scene(frameImage(color)).image,
        layout: scene([frame(color, leaf)]).layout,
      }));
      return elementDiff(before!.image, after!.image, before!.layout, after!.layout)!;
    };

    it("should mark only the element that changed in it when its document was measured", () => {
      expect(boxesOf(diffFrame(false).current)).toEqual([
        { x: 10, y: 30, width: 20, height: 10, reason: "pixels" },
      ]);
    });

    it("should mark the whole iframe when it's one box", () => {
      expect(boxesOf(diffFrame(true).current)).toEqual([
        { x: 5, y: 5, width: 110, height: 50, reason: "pixels" },
      ]);
    });
  });

  it("should mark nothing for identical images", () => {
    const result = diff([box(10)], [box(10)]);

    expect(result).toEqual({ baseline: [], current: [], plainChangedPixelCount: 0 });
  });

  it("should mark an element that moved by one pixel on both images", () => {
    const result = diff([box(10)], [box(11)]);

    expect(boxesOf(result.baseline)).toEqual([
      { x: 10, y: 20, width: 10, height: 10, reason: "moved" },
    ]);
    expect(boxesOf(result.current)).toEqual([
      { x: 11, y: 20, width: 10, height: 10, reason: "moved" },
    ]);
  });

  it("should mark each element that moved on its own, and not one that only followed", () => {
    const result = diff([box(5), box(25), box(45), box(65)], [box(5), box(28), box(51), box(71)]);

    expect(boxesOf(result.current)).toEqual([
      { x: 28, y: 20, width: 10, height: 10, reason: "moved" },
      { x: 51, y: 20, width: 10, height: 10, reason: "moved" },
    ]);
  });

  it("should mark an element that grew, and not the siblings it pushed along", () => {
    const result = diff([box(5), box(25), box(45)], [box(5, 14), box(29), box(49)]);

    expect(boxesOf(result.baseline)).toEqual([
      { x: 5, y: 20, width: 10, height: 10, reason: "resized" },
    ]);
    expect(boxesOf(result.current)).toEqual([
      { x: 5, y: 20, width: 14, height: 10, reason: "resized" },
    ]);
  });

  it("should mark both an element that grew and a sibling that also moved on its own", () => {
    const result = diff([box(5), box(25), box(45)], [box(5, 14), box(29), box(52)]);

    expect(boxesOf(result.current)).toEqual(
      expect.arrayContaining([
        { x: 5, y: 20, width: 14, height: 10, reason: "resized" },
        { x: 52, y: 20, width: 10, height: 10, reason: "moved" },
      ]),
    );
    expect(result.current).toHaveLength(2);
  });

  it("should mark a button that shrank, and not the card that shrank around it", () => {
    const card = (height: number, button: number): Spec => ({
      x: 10,
      y: 10,
      width: 60,
      height,
      color: [240, 240, 240, 255],
      children: [{ x: 18, y: 18, width: 30, height: button, color: BLUE }],
    });

    const result = diff([card(40, 24)], [card(32, 16)]);

    expect(boxesOf(result.baseline)).toEqual([
      { x: 18, y: 18, width: 30, height: 24, reason: "resized" },
    ]);
    expect(boxesOf(result.current)).toEqual([
      { x: 18, y: 18, width: 30, height: 16, reason: "resized" },
    ]);
  });

  it("should mark the cell whose styling changed, and not the cell that made room for it", () => {
    const row = (split: number, authored: number): Spec => ({
      x: 0,
      y: 20,
      width: WIDTH,
      height: 20,
      color: WHITE,
      children: [
        { x: 0, y: 20, width: split, height: 20, color: BLUE, authored },
        { x: split, y: 20, width: WIDTH - split, height: 20, color: RED },
      ],
    });

    const result = diff([row(40, 0)], [row(50, 1)]);

    expect(boxesOf(result.current)).toEqual([
      { x: 0, y: 20, width: 50, height: 20, reason: "resized" },
    ]);
  });

  it("should not mark items that only re-centred when the tallest one beside them grew", () => {
    const row = (tallest: number): Spec => {
      const middle = 10 + tallest / 2;
      return {
        x: 0,
        y: 10,
        width: WIDTH,
        height: tallest,
        color: WHITE,
        children: [
          { x: 5, y: middle - 5, width: 10, height: 10, color: BLUE },
          { x: 25, y: 10, width: 10, height: tallest, color: RED },
          { x: 45, y: middle - 5, width: 10, height: 10, color: BLUE },
        ],
      };
    };

    const result = diff([row(20)], [row(28)]);

    expect(boxesOf(result.current)).toEqual([
      { x: 25, y: 10, width: 10, height: 28, reason: "resized" },
    ]);
  });

  it("should mark a button that shrank, and not the line it sits on that shrank less", () => {
    const line = (height: number, button: number): Spec => ({
      x: 0,
      y: 10,
      width: WIDTH,
      height,
      color: [240, 240, 240, 255],
      children: [{ x: 10, y: 10, width: 30, height: button, color: BLUE }],
    });

    const result = diff([line(32, 32)], [line(26, 24)]);

    expect(boxesOf(result.current)).toEqual([
      { x: 10, y: 10, width: 30, height: 24, reason: "resized" },
    ]);
  });

  it("should mark a removed outlined button, and not the card that shows through it", () => {
    const button: Spec = {
      x: 20,
      y: 20,
      width: 40,
      height: 20,
      fill: "none",
      border: 1,
      label: "test connection",
      children: [{ x: 26, y: 26, width: 28, height: 8, label: "label" }],
    };
    const card = (children: Spec[]): Spec => ({
      x: 10,
      y: 10,
      width: 100,
      height: 40,
      color: [235, 235, 235, 255],
      children,
    });

    const result = diff([card([button])], [card([])]);

    expect(boxesOf(result.baseline)).toEqual([
      { x: 20, y: 20, width: 40, height: 20, reason: "removed" },
    ]);
    expect(result.current).toEqual([]);
  });

  it("should mark nothing for a change only a screen reader would notice", () => {
    const result = diff(
      [box(5, 10, { label: "Save" }), box(25)],
      [box(5, 10, { label: "Save draft" }), box(25, 10, { color: RED })],
    );

    expect(boxesOf(result.current)).toEqual([
      { x: 25, y: 20, width: 10, height: 10, reason: "pixels" },
    ]);
  });

  it("should mark an element that was hidden on the baseline, beside another change", () => {
    const { baseline, current } = diff(
      [box(10, 20, { color: RED }), box(60, 20, { color: BLUE })],
      [box(10, 20, { color: RED, hidden: true }), box(60, 20, { color: INK })],
    );

    expect(boxesOf(baseline)).toEqual([
      { x: 10, y: 20, width: 20, height: 10, reason: "pixels" },
      { x: 60, y: 20, width: 20, height: 10, reason: "pixels" },
    ]);
    expect(boxesOf(current)).toEqual([{ x: 60, y: 20, width: 20, height: 10, reason: "pixels" }]);
  });

  it("should mark an added element only on the current image, and not what it pushed along", () => {
    const result = diff(
      [box(5, 10, { label: "a" }), box(25, 10, { label: "b" })],
      [
        box(5, 10, { label: "a" }),
        box(25, 10, { label: "new", color: BLUE }),
        box(45, 10, { label: "b" }),
      ],
    );

    expect(result.baseline).toEqual([]);
    expect(boxesOf(result.current)).toEqual([
      { x: 25, y: 20, width: 10, height: 10, reason: "added" },
    ]);
  });

  it("should mark a removed element only on the baseline", () => {
    const result = diff(
      [
        box(5, 10, { label: "a" }),
        box(25, 10, { label: "gone", color: BLUE }),
        box(45, 10, { label: "b" }),
      ],
      [box(5, 10, { label: "a" }), box(25, 10, { label: "b" })],
    );

    expect(boxesOf(result.baseline)).toEqual([
      { x: 25, y: 20, width: 10, height: 10, reason: "removed" },
    ]);
    expect(result.current).toEqual([]);
  });

  it("should mark what changed under an unchanged backdrop, and not the backdrop", () => {
    const backdrop: Spec = {
      x: 0,
      y: 0,
      width: WIDTH,
      height: HEIGHT,
      color: BACKDROP,
      fill: "translucent",
      inFlow: false,
    };

    const result = diff(
      [box(10), box(40), backdrop],
      [box(10), box(40, 10, { color: RED }), backdrop],
    );

    expect(boxesOf(result.current)).toEqual([
      { x: 40, y: 20, width: 10, height: 10, reason: "pixels" },
    ]);
  });

  it("should not mark an element that only re-centred because what's in it shrank", () => {
    const dialog = (height: number, button: number): Spec => ({
      x: 30,
      y: (HEIGHT - height) / 2,
      width: 60,
      height,
      color: [250, 250, 250, 255],
      inFlow: false,
      children: [{ x: 40, y: (HEIGHT - height) / 2 + 6, width: 30, height: button, color: BLUE }],
    });

    const result = diff([dialog(40, 28)], [dialog(32, 20)]);

    expect(boxesOf(result.current)).toEqual([
      { x: 40, y: 20, width: 30, height: 20, reason: "resized" },
    ]);
  });

  it("should keep a mark under a panel painted over the element", () => {
    const panel: Spec = { x: 30, y: 0, width: 30, height: HEIGHT, color: WHITE, inFlow: false };

    const result = diff([box(20, 30), panel], [box(20, 30, { color: RED }), panel]);

    expect(result.current).toHaveLength(1);
    expect(result.current[0]!.covers).toEqual([{ x: 30, y: 0, width: 30, height: HEIGHT }]);
  });

  it("should mark the changed pixels when no element explains them", () => {
    const baseline = scene([]);
    const current = scene([]);
    current.image.data.set(RED, (5 * WIDTH + 5) * 4);
    current.image.data.set(RED, (5 * WIDTH + 6) * 4);

    const result = elementDiff(baseline.image, current.image, baseline.layout, current.layout)!;

    expect(result.current.length).toBeGreaterThan(0);
    expect(result.baseline.length).toBeGreaterThan(0);
  });

  it("should return null when a layout doesn't fit its screenshot", () => {
    const baseline = scene([box(10)]);
    const current = scene([box(10)]);

    expect(
      elementDiff(baseline.image, current.image, baseline.layout, {
        ...current.layout,
        width: WIDTH * 2,
      }),
    ).toBeNull();
  });
});
