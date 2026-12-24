import type { Frame, Page } from "playwright";

import { LAYOUT_VERSION, type Layout, type LayoutBox } from "@ovr/diff-analysis/layout";

const MAX_BOXES = 20_000;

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

type Clip = { left: number; top: number; right: number; bottom: number };

type CollectOptions = {
  maxBoxes: number;
  leafTags: string[];
  fullPage: boolean;
  frames: (Node | null)[];
};

type FrameSlot = {
  frame: number;
  box: number;
  x: number;
  y: number;
  clip: Clip;
};

type Collected = Omit<Layout, "version"> & {
  canvasPainted: boolean;
  frames: FrameSlot[];
};

const collectBoxes = ({ maxBoxes, leafTags, fullPage, frames }: CollectOptions): Collected => {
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
  const slots: FrameSlot[] = [];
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
    const frame = frames.indexOf(element);
    // A see-through or scaled iframe doesn't paint its boxes where they're laid out.
    const scaled =
      frame >= 0 && Math.abs(rect.right - rect.left - (element as HTMLElement).offsetWidth) > 0.5;
    if (recorded && frame >= 0 && shown && opacity === 1 && !scaled) {
      const x = rect.left + px(style.borderLeftWidth) + px(style.paddingLeft);
      const y = rect.top + px(style.borderTopWidth) + px(style.paddingTop);
      const viewport = intersect(clip, {
        left: x,
        top: y,
        right: x + element.clientWidth - px(style.paddingLeft) - px(style.paddingRight),
        bottom: y + element.clientHeight - px(style.paddingTop) - px(style.paddingBottom),
      });
      slots.push({ frame, box: index, x, y, clip: viewport });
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
    canvasPainted: canvasColor !== undefined,
    truncated: state.truncated,
    boxes,
    frames: slots,
  };
};

const visibleIn = (
  [x, y, width, height]: [number, number, number, number],
  slot: FrameSlot,
): LayoutBox["visible"] => {
  const left = Math.round(Math.max(x + slot.x, slot.clip.left));
  const top = Math.round(Math.max(y + slot.y, slot.clip.top));
  const right = Math.round(Math.min(x + slot.x + width, slot.clip.right));
  const bottom = Math.round(Math.min(y + slot.y + height, slot.clip.bottom));
  return right > left && bottom > top ? [left, top, right - left, bottom - top] : null;
};

const collectFrame = async (
  frame: Frame,
  fullPage: boolean,
  maxBoxes: number,
): Promise<Omit<Collected, "frames">> => {
  const children = frame.childFrames();
  const elements = await Promise.all(
    children.map((child) => child.frameElement().catch(() => null)),
  );
  const { frames, ...layout } = await frame.evaluate(collectBoxes, {
    maxBoxes,
    leafTags: LEAF_TAGS,
    fullPage,
    frames: elements,
  });

  for (const slot of frames) {
    const inner = await collectFrame(
      children[slot.frame]!,
      false,
      maxBoxes - layout.boxes.length,
    ).catch(() => null);
    if (!inner) {
      continue;
    }
    const host = layout.boxes[slot.box]!;
    const offset = layout.boxes.length;
    // An iframe shows its document's canvas color, which the document's own boxes don't paint.
    const canvas =
      host.fill === "none" && inner.canvasPainted && (inner.canvas & 0xff) === 0xff
        ? { fill: "opaque" as const, background: inner.canvas }
        : {};
    layout.boxes[slot.box] = { ...host, ...canvas, leaf: false };
    layout.boxes.push(
      ...inner.boxes.map((box) => ({
        ...box,
        x: box.x + slot.x,
        y: box.y + slot.y,
        visible: box.visible && visibleIn(box.visible, slot),
        parent: box.parent < 0 ? slot.box : box.parent + offset,
        // Paints right after the iframe, before anything that paints over it.
        paint: host.paint + (box.paint + 1) / (inner.boxes.length + 1),
      })),
    );
    layout.truncated ||= inner.truncated;
  }

  [...layout.boxes.keys()]
    .sort((a, b) => layout.boxes[a]!.paint - layout.boxes[b]!.paint)
    .forEach((index, paint) => {
      layout.boxes[index]!.paint = paint;
    });
  return layout;
};

type CollectLayoutOptions = { fullPage: boolean };

/**
 * Records the boxes the page laid out, with how each one paints, so a diff can
 * mark whole elements rather than pixels. Call it right after the screenshot,
 * while the page still shows what was captured. Animations are stopped while
 * it measures, the way Playwright stops them for a screenshot: endless ones at
 * their start, the rest at their end.
 */
export const collectLayout = (page: Page, { fullPage }: CollectLayoutOptions): Promise<Layout> =>
  collectFrame(page.mainFrame(), fullPage, MAX_BOXES).then(
    ({ canvasPainted: _, ...layout }): Layout => ({ version: LAYOUT_VERSION, ...layout }),
  );
