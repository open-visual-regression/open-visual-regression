import type { ElementHandle, Frame, JSHandle, Page } from "playwright";

import { LAYOUT_VERSION, type Layout, type LayoutBox } from "@ovr/diff-analysis/layout";

const MAX_BOXES = 20_000;

/** How long to wait for an iframe's document to be measured before leaving it as one box. */
const FRAME_TIMEOUT_MS = 5_000;

/** CSS replaced elements, form controls and svg: what's inside them isn't laid out as boxes. */
const LEAF_TAGS = [
  "img",
  "svg",
  "canvas",
  "video",
  "iframe",
  "embed",
  "object",
  "picture",
  "input",
  "textarea",
  "select",
  "progress",
  "meter",
];

type CollectOptions = {
  maxBoxes: number;
  leafTags: string[];
  fullPage: boolean;
};

/** An iframe whose document can be measured and added in its box: where its content area sits and the part of it that shows. */
type FrameSlot<Handle> = {
  box: number;
  x: number;
  y: number;
  clip: { left: number; top: number; right: number; bottom: number };
  element: Handle;
};

type Collected<Handle> = Omit<Layout, "version"> & {
  /** Whether the document sets the color of its canvas, rather than leaving it to what's behind. */
  paintsCanvas: boolean;
  frames: FrameSlot<Handle>[];
};

const collectBoxes = ({ maxBoxes, leafTags, fullPage }: CollectOptions): Collected<Element> => {
  type Clip = { left: number; top: number; right: number; bottom: number };
  type Context = {
    flow: Clip;
    absolute: Clip;
    fixed: Clip;
    opacity: number;
    parentDisplay: string;
  };
  type Order = { positioned: boolean; z: number | null; stacking: boolean };
  type Box = Layout["boxes"][number];

  const animations = document.getAnimations();
  const endless = animations.filter(
    (animation) => animation.effect?.getComputedTiming().endTime === Infinity,
  );
  animations.forEach((animation) => {
    if (endless.includes(animation)) {
      animation.cancel();
    } else if (animation.playbackRate !== 0) {
      animation.finish();
    }
  });

  const hash = (text: string) =>
    Array.from(text).reduce(
      (value, char) => Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0,
      2166136261,
    );

  const swatch = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const colors = new Map<string, number>();
  const rgba = (color: string): number => {
    const known = colors.get(color);
    if (known !== undefined) {
      return known;
    }
    swatch.clearRect(0, 0, 1, 1);
    swatch.fillStyle = color;
    swatch.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, alpha = 0] = swatch.getImageData(0, 0, 1, 1).data;
    const value = ((red << 24) | (green << 16) | (blue << 8) | alpha) >>> 0;
    colors.set(color, value);
    return value;
  };
  const alphaOf = (color: string) => (rgba(color) & 0xff) / 255;

  const offsetX = fullPage ? window.scrollX : 0;
  const offsetY = fullPage ? window.scrollY : 0;
  const width = fullPage ? document.documentElement.scrollWidth : window.innerWidth;
  const height = fullPage ? document.documentElement.scrollHeight : window.innerHeight;
  const page: Clip = { left: 0, top: 0, right: width, bottom: height };
  const unclipped: Clip = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };

  const unit = (value: number) => Math.round(value * 64) / 64;
  const px = (value: string) => Number.parseFloat(value) || 0;
  const toClip = (rect: DOMRect): Clip => ({
    left: rect.left + offsetX,
    top: rect.top + offsetY,
    right: rect.right + offsetX,
    bottom: rect.bottom + offsetY,
  });
  const intersect = (a: Clip, b: Clip): Clip => ({
    left: Math.max(a.left, b.left),
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
  });
  const pixels = (clip: Clip): Box["visible"] => {
    const left = Math.round(clip.left);
    const top = Math.round(clip.top);
    const right = Math.round(clip.right);
    const bottom = Math.round(clip.bottom);
    return right > left && bottom > top ? [left, top, right - left, bottom - top] : null;
  };

  const borderOf = (style: CSSStyleDeclaration): Box["border"] =>
    (["top", "right", "bottom", "left"] as const).map((side) => {
      const lineStyle = style.getPropertyValue(`border-${side}-style`);
      const visible =
        lineStyle !== "none" &&
        lineStyle !== "hidden" &&
        alphaOf(style.getPropertyValue(`border-${side}-color`)) > 0;
      return visible ? px(style.getPropertyValue(`border-${side}-width`)) : 0;
    }) as Box["border"];

  const lengths = (value: string) =>
    (value.match(/-?[\d.]+px/g) ?? []).map((length) => Number.parseFloat(length));
  const shadowsOf = (value: string) =>
    value === "none"
      ? []
      : value.split(/,(?![^(]*\))/).filter((shadow) => !shadow.includes("inset"));
  const shadowReach = (shadow: string) => {
    const [x = 0, y = 0, blur = 0, spread = 0] = lengths(shadow);
    return Math.max(Math.abs(x), Math.abs(y)) + blur + Math.max(spread, 0);
  };
  const inkOf = (style: CSSStyleDeclaration) =>
    Math.min(
      64,
      Math.ceil(
        Math.max(
          0,
          ...shadowsOf(style.boxShadow).map(shadowReach),
          ...shadowsOf(style.textShadow).map(shadowReach),
          ...(style.filter.match(/drop-shadow\([^)]*\)/g) ?? []).map(shadowReach),
          style.outlineStyle === "none"
            ? 0
            : px(style.outlineWidth) + Math.max(px(style.outlineOffset), 0),
        ),
      ),
    );

  const containsFixed = (style: CSSStyleDeclaration) =>
    style.transform !== "none" ||
    style.translate !== "none" ||
    style.rotate !== "none" ||
    style.scale !== "none" ||
    style.perspective !== "none" ||
    style.filter !== "none" ||
    (style.backdropFilter || "none") !== "none" ||
    /paint|layout|strict|content/.test(style.contain) ||
    /transform|perspective|filter/.test(style.willChange);

  const stacks = (style: CSSStyleDeclaration, zApplies: boolean) =>
    (zApplies && style.zIndex !== "auto") ||
    style.position === "fixed" ||
    style.position === "sticky" ||
    Number(style.opacity) < 1 ||
    containsFixed(style) ||
    style.mixBlendMode !== "normal" ||
    style.isolation === "isolate" ||
    style.clipPath !== "none" ||
    (style.maskImage || "none") !== "none" ||
    /opacity|z-index|mask|clip-path|isolation|mix-blend-mode/.test(style.willChange);

  const leafContent = (element: Element) => {
    if (element instanceof HTMLImageElement) {
      return element.currentSrc || element.src;
    }
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement
    ) {
      return `${element.type}|${element.value}`;
    }
    return element.outerHTML.slice(0, 4096);
  };

  const childNodesOf = (element: Element): Node[] => {
    if (element.shadowRoot) {
      return Array.from(element.shadowRoot.childNodes);
    }
    if (element instanceof HTMLSlotElement) {
      const assigned = element.assignedNodes({ flatten: true });
      return assigned.length > 0 ? assigned : Array.from(element.childNodes);
    }
    return Array.from(element.childNodes);
  };

  const canvasColor = [document.documentElement, document.body]
    .map((element) => rgba(getComputedStyle(element).backgroundColor))
    .find((color) => (color & 0xff) > 0);
  const bodyPaintsCanvas =
    (rgba(getComputedStyle(document.documentElement).backgroundColor) & 0xff) === 0;

  const boxes: Box[] = [];
  const orders: Order[] = [];
  const frames: FrameSlot<Element>[] = [];
  const range = document.createRange();
  const leaves = new Set(leafTags);
  const state = { truncated: false };

  const record = (box: Box, order: Order) => {
    if (boxes.length >= maxBoxes) {
      state.truncated = true;
      return false;
    }
    boxes.push(box);
    orders.push(order);
    return true;
  };

  const recordText = (node: Node, parent: number, clip: Clip) => {
    const content = (node.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!content) {
      return;
    }
    range.selectNodeContents(node);
    const text = hash(content);
    Array.from(range.getClientRects())
      .map(toClip)
      .filter((line) => line.right > line.left && line.bottom > line.top)
      .forEach((line) =>
        record(
          {
            x: unit(line.left),
            y: unit(line.top),
            width: unit(line.right - line.left),
            height: unit(line.bottom - line.top),
            visible: pixels(intersect(line, clip)),
            hidden: false,
            parent,
            kind: "text",
            tag: "#text",
            role: "",
            label: "",
            text,
            authored: 0,
            paint: 0,
            fill: "none",
            background: 0,
            border: [0, 0, 0, 0],
            ink: 0,
            margin: [0, 0, 0, 0],
            inFlow: true,
            leaf: true,
          },
          { positioned: false, z: null, stacking: false },
        ),
      );
  };

  const walk = (element: Element, parent: number, context: Context): void => {
    const style = getComputedStyle(element);
    if (style.display === "none") {
      return;
    }
    if (style.display === "contents") {
      childNodesOf(element).forEach((node) =>
        node instanceof Element ? walk(node, parent, context) : undefined,
      );
      return;
    }
    const opacity = context.opacity * Number(style.opacity);
    if (opacity === 0) {
      return;
    }
    const tag = element.tagName.toLowerCase();
    const position = style.position;
    const clips: Record<string, Clip> = { fixed: context.fixed, absolute: context.absolute };
    const clip = clips[position] ?? context.flow;
    const rect = toClip(element.getBoundingClientRect());
    const shown = style.visibility === "visible";
    const background = rgba(style.backgroundColor);
    const hasImage = style.backgroundImage !== "none";
    const alpha = ((background & 0xff) / 255) * opacity;
    const paintsCanvas = element === document.body && bodyPaintsCanvas;
    const covers = (hasImage && opacity === 1) || alpha >= 0.999;
    const paints = shown && !paintsCanvas && (hasImage || alpha > 0);
    const solid = covers ? "opaque" : "translucent";
    const fill = paints ? solid : "none";
    const zApplies = position !== "static" || /flex|grid/.test(context.parentDisplay);
    const index = boxes.length;
    const recorded = record(
      {
        x: unit(rect.left),
        y: unit(rect.top),
        width: unit(rect.right - rect.left),
        height: unit(rect.bottom - rect.top),
        visible: shown ? pixels(intersect(rect, clip)) : null,
        hidden: !shown,
        parent,
        kind: "element",
        tag,
        role: element.getAttribute("role") ?? "",
        label: (
          element.getAttribute("aria-label") ??
          element.getAttribute("alt") ??
          element.getAttribute("title") ??
          childNodesOf(element)
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent ?? "")
            .join(" ")
        )
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 40),
        text: leaves.has(tag) ? hash(leafContent(element)) : 0,
        authored: hash(
          `${element.getAttribute("class") ?? ""}|${element.getAttribute("style") ?? ""}`,
        ),
        paint: 0,
        fill,
        background: hasImage ? -1 : ((background & 0xffffff00) | Math.round(alpha * 255)) >>> 0,
        border: shown ? borderOf(style) : [0, 0, 0, 0],
        ink: shown ? inkOf(style) : 0,
        margin: [
          px(style.marginTop),
          px(style.marginRight),
          px(style.marginBottom),
          px(style.marginLeft),
        ],
        inFlow: position !== "absolute" && position !== "fixed",
        leaf: leaves.has(tag),
      },
      {
        positioned: position !== "static",
        z: zApplies && style.zIndex !== "auto" ? Number(style.zIndex) : null,
        stacking: stacks(style, zApplies),
      },
    );
    if (recorded && element instanceof HTMLIFrameElement && shown && opacity === 1) {
      const scaled =
        Math.abs(rect.right - rect.left - element.offsetWidth) > 0.5 ||
        Math.abs(rect.bottom - rect.top - element.offsetHeight) > 0.5;
      const x = rect.left + px(style.borderLeftWidth) + px(style.paddingLeft);
      const y = rect.top + px(style.borderTopWidth) + px(style.paddingTop);
      const content = intersect(clip, {
        left: x,
        top: y,
        right: x + element.clientWidth - px(style.paddingLeft) - px(style.paddingRight),
        bottom: y + element.clientHeight - px(style.paddingTop) - px(style.paddingBottom),
      });
      if (!scaled && content.right > content.left && content.bottom > content.top) {
        frames.push({ box: index, x, y, clip: content, element });
      }
    }
    if (!recorded || leaves.has(tag)) {
      return;
    }

    const clipsX = style.overflowX !== "visible" || /paint|strict|content/.test(style.contain);
    const clipsY = style.overflowY !== "visible" || /paint|strict|content/.test(style.contain);
    const own: Clip = {
      left: clipsX ? rect.left + px(style.borderLeftWidth) : unclipped.left,
      right: clipsX ? rect.right - px(style.borderRightWidth) : unclipped.right,
      top: clipsY ? rect.top + px(style.borderTopWidth) : unclipped.top,
      bottom: clipsY ? rect.bottom - px(style.borderBottomWidth) : unclipped.bottom,
    };
    const flow = intersect(clip, own);
    const block = containsFixed(style);
    const inner: Context = {
      flow,
      absolute: position !== "static" || block ? flow : context.absolute,
      fixed: block ? flow : context.fixed,
      opacity,
      parentDisplay: style.display,
    };
    const nodes = childNodesOf(element);
    if (shown) {
      nodes
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .forEach((node) => recordText(node, index, flow));
    }
    nodes.forEach((node) => (node instanceof Element ? walk(node, index, inner) : undefined));
  };

  walk(document.body, -1, {
    flow: page,
    absolute: page,
    fixed: page,
    opacity: 1,
    parentDisplay: "block",
  });

  const childrenOf = boxes.map((): number[] => []);
  boxes.forEach((box, index) => childrenOf[box.parent]?.push(index));
  const sequence: number[] = [];
  const byZ = (a: number, b: number) => (orders[a]!.z ?? 0) - (orders[b]!.z ?? 0);
  const paintFlow = (root: number): void =>
    childrenOf[root]!.forEach((child) => {
      const { stacking, positioned } = orders[child]!;
      if (stacking || positioned) {
        return;
      }
      sequence.push(child);
      paintFlow(child);
    });
  const paintStackingContext = (root: number): void => {
    sequence.push(root);
    const negative: number[] = [];
    const positioned: number[] = [];
    const positive: number[] = [];
    const collect = (node: number): void =>
      childrenOf[node]!.forEach((child) => {
        const { stacking, positioned: isPositioned, z } = orders[child]!;
        if (stacking) {
          [negative, positioned, positive][Math.sign(z ?? 0) + 1]!.push(child);
          return;
        }
        if (isPositioned) {
          positioned.push(child);
        }
        collect(child);
      });
    collect(root);
    negative.sort(byZ).forEach(paintStackingContext);
    paintFlow(root);
    positioned.forEach((node) => {
      if (orders[node]!.stacking) {
        paintStackingContext(node);
        return;
      }
      sequence.push(node);
      paintFlow(node);
    });
    positive.sort(byZ).forEach(paintStackingContext);
  };
  boxes.forEach((box, index) => (box.parent < 0 ? paintStackingContext(index) : undefined));
  sequence.forEach((index, order) => {
    boxes[index]!.paint = order;
  });

  endless.forEach((animation) => animation.play());

  return {
    width,
    height,
    canvas: canvasColor ?? 0xffffffff,
    paintsCanvas: canvasColor !== undefined,
    truncated: state.truncated,
    boxes,
    frames,
  };
};

type Measured = Omit<Layout, "version"> & { paintsCanvas: boolean };

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
  const timer: { id?: ReturnType<typeof setTimeout> } = {};
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer.id = setTimeout(() => reject(new Error("Timed out measuring an iframe")), ms);
    }),
  ]).finally(() => clearTimeout(timer.id));
};

/**
 * Adds a measured iframe document to its parent's boxes, in the iframe's box:
 * its boxes moved to where the iframe's content shows and clipped to it, the
 * iframe no longer a leaf, and painted right after the iframe.
 */
const placeFrame = (
  parent: Measured,
  slot: Omit<FrameSlot<unknown>, "element">,
  inner: Measured,
): Measured => {
  const offset = parent.boxes.length;
  const pixels = (left: number, top: number, right: number, bottom: number) => {
    const clipped = [
      Math.round(Math.max(left, slot.clip.left)),
      Math.round(Math.max(top, slot.clip.top)),
      Math.round(Math.min(right, slot.clip.right)),
      Math.round(Math.min(bottom, slot.clip.bottom)),
    ] as const;
    const [l, t, r, b] = clipped;
    return r > l && b > t ? ([l, t, r - l, b - t] as LayoutBox["visible"]) : null;
  };
  const moved = inner.boxes.map(
    (box): LayoutBox => ({
      ...box,
      x: box.x + slot.x,
      y: box.y + slot.y,
      visible: box.visible
        ? pixels(
            box.visible[0] + slot.x,
            box.visible[1] + slot.y,
            box.visible[0] + box.visible[2] + slot.x,
            box.visible[1] + box.visible[3] + slot.y,
          )
        : null,
      parent: box.parent < 0 ? slot.box : box.parent + offset,
    }),
  );

  const frameBox = parent.boxes[slot.box]!;
  const opaqueCanvas = inner.paintsCanvas && (inner.canvas & 0xff) === 0xff;
  const host: LayoutBox = {
    ...frameBox,
    leaf: false,
    ...(frameBox.fill === "none" && opaqueCanvas
      ? { fill: "opaque" as const, background: inner.canvas }
      : {}),
  };

  // Paint the frame's boxes, in their own order, right after the iframe.
  const order = [
    ...parent.boxes.map((box, index) => ({ key: box.paint, sub: -1, index })),
    ...moved.map((box, index) => ({ key: frameBox.paint, sub: box.paint, index: index + offset })),
  ].sort((a, b) => a.key - b.key || a.sub - b.sub);
  const boxes = [...parent.boxes.slice(0, slot.box), host, ...parent.boxes.slice(slot.box + 1)];
  boxes.push(...moved);
  order.forEach(({ index }, paint) => {
    boxes[index] = { ...boxes[index]!, paint };
  });

  return { ...parent, truncated: parent.truncated || inner.truncated, boxes };
};

/** Measures a document, then each iframe in it that can be read, and adds their boxes to its own. */
const collectFrame = async (
  frame: Frame,
  fullPage: boolean,
  maxBoxes: number,
): Promise<Measured> => {
  const handle: JSHandle<Collected<Element>> = await frame.evaluateHandle(collectBoxes, {
    maxBoxes,
    leafTags: LEAF_TAGS,
    fullPage,
  });
  try {
    const { frames: slots, ...own } = await handle.evaluate(({ frames, ...layout }) => ({
      ...layout,
      frames: frames.map(({ element: _, ...slot }) => slot),
    }));
    const elements = await handle.evaluateHandle(({ frames }) =>
      frames.map(({ element }) => element),
    );
    const properties = await elements.getProperties();
    const measured: Measured = own;
    return await slots.reduce(async (soFar, slot, index) => {
      const layout = await soFar;
      const budget = MAX_BOXES - layout.boxes.length;
      const element = properties.get(String(index))?.asElement() as ElementHandle | null;
      if (budget <= 0 || !element) {
        return budget <= 0 ? { ...layout, truncated: true } : layout;
      }
      const inner = await withTimeout(
        element.contentFrame().then((child) => (child ? collectFrame(child, false, budget) : null)),
        FRAME_TIMEOUT_MS,
      ).catch(() => null);
      return inner ? placeFrame(layout, slot, inner) : layout;
    }, Promise.resolve(measured));
  } finally {
    await handle.dispose();
  }
};

/**
 * Records the boxes the page laid out, with how each one paints, so a diff can
 * mark whole elements rather than pixels. Call it right after the screenshot,
 * while the page still shows what was captured. Animations are stopped while
 * it measures, the way Playwright stops them for a screenshot: endless ones at
 * their start, the rest at their end.
 *
 * What's in an iframe is measured too, cross-origin ones included, and added
 * in the iframe's box, so a change in it marks the element that changed
 * rather than the whole iframe. An iframe that's see-through, scaled or can't
 * be read stays one box.
 */
export const collectLayout = (page: Page, { fullPage }: { fullPage: boolean }): Promise<Layout> =>
  collectFrame(page.mainFrame(), fullPage, MAX_BOXES).then(
    ({ paintsCanvas: _, ...layout }): Layout => ({ version: LAYOUT_VERSION, ...layout }),
  );
