export const MUTATION_TYPES = [
  "padding",
  "margin",
  "size",
  "font",
  "color",
  "background",
  "text",
  "insert",
  "remove",
  "nudge",
  "token",
] as const;

export type MutationType = (typeof MUTATION_TYPES)[number];

/** An element as the page laid it out, with hashes of how it looks and its own text. */
export type TruthBox = {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  shown: boolean;
  look: number;
  text: number;
  /** Id of the element it sits in, -1 for none. */
  parent: number;
  /** Hash of its markup, the same for identical siblings. */
  shape: number;
};

type EvalWindow = Window & { __ovrEval?: { ids: Map<Element, number> } };

export type Mutation = { type: MutationType; detail: string; target: number | null };

/** Stops animations and transitions, so two captures of an unchanged page match. */
export const freezePage = () =>
  new Promise<void>((resolve) => {
    const style = document.createElement("style");
    style.textContent =
      "*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }";
    document.head.append(style);
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

export const nextFrames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

/**
 * Records every element's box, a hash of the styles that don't depend on
 * layout, and a hash of its own text, giving each element an id that stays the
 * same across calls.
 */
export const snapshotTruth = (): TruthBox[] => {
  const holder: EvalWindow = window;
  const state = (holder.__ovrEval ??= { ids: new Map() });
  const hash = (text: string) => {
    let value = 2166136261;
    for (let index = 0; index < text.length; index++) {
      value = Math.imul(value ^ text.charCodeAt(index), 16777619) >>> 0;
    }
    return value;
  };
  const layoutDependent =
    /^(width|height|inline-size|block-size|top|right|bottom|left|inset.*|margin.*|padding.*|transform-origin|perspective-origin|grid-template-columns|grid-template-rows)$/;
  const elements = Array.from(document.body.querySelectorAll("*"));
  elements.forEach((element) => {
    if (!state.ids.has(element)) {
      state.ids.set(element, state.ids.size);
    }
  });
  return elements.map((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const look = Array.from(style)
      .filter((name) => !name.startsWith("--") && !layoutDependent.test(name))
      .map((name) => style.getPropertyValue(name))
      .join("|");
    const text = Array.from(element.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent ?? "")
      .join("");
    return {
      id: state.ids.get(element)!,
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY,
      width: rect.width,
      height: rect.height,
      shown: style.visibility === "visible" && rect.width > 0 && rect.height > 0,
      look: hash(look),
      text: hash(text),
      parent: element.parentElement ? (state.ids.get(element.parentElement) ?? -1) : -1,
      shape: hash(element.outerHTML),
    };
  });
};

type MutateInput = { type: MutationType; seed: number };

/** Applies one seeded random change of the given type to a visible element, or null when none fits. */
export const mutate = ({ type, seed }: MutateInput): Mutation | null => {
  const holder: EvalWindow = window;
  const state = holder.__ovrEval!;
  const generator = { value: seed >>> 0 };
  const random = () => {
    generator.value = (generator.value + 0x6d2b79f5) >>> 0;
    const mixed = Math.imul(generator.value ^ (generator.value >>> 15), generator.value | 1);
    const spread = mixed ^ (mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61));
    return ((spread ^ (spread >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(items: readonly T[]): T | undefined =>
    items[Math.floor(random() * items.length)];
  const px = (value: string) => Number.parseFloat(value) || 0;
  const palette = ["rgb(220, 38, 38)", "rgb(37, 99, 235)", "rgb(22, 163, 74)", "rgb(147, 51, 234)"];
  const root = document.querySelector("#storybook-root") ?? document.body;
  const ownText = (element: Element) =>
    Array.from(element.childNodes).find(
      (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
    );
  const describe = (element: Element) =>
    `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""} "${(element.textContent ?? "").trim().slice(0, 24)}"`;

  if (type === "token") {
    const rootStyle = getComputedStyle(document.documentElement);
    const name = pick(
      Array.from(rootStyle).filter(
        (property) =>
          property.startsWith("--") &&
          /^(#|rgb|hsl|oklch|oklab|lab|lch|color\()/.test(
            rootStyle.getPropertyValue(property).trim(),
          ),
      ),
    );
    if (!name) {
      return null;
    }
    const value = rootStyle.getPropertyValue(name).trim();
    document.documentElement.style.setProperty(name, `color-mix(in oklab, ${value} 70%, black)`);
    return { type, detail: name, target: null };
  }

  const candidates = Array.from(root.querySelectorAll("*")).filter((element) => {
    if (!(element instanceof HTMLElement)) {
      return false;
    }
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    if (rect.width * rect.height < 16 || style.visibility !== "visible") {
      return false;
    }
    const fits: Partial<Record<MutationType, () => boolean>> = {
      padding: () => style.display !== "inline" && style.display !== "contents",
      font: () => ownText(element) !== undefined,
      insert: () => element.parentElement !== null && element !== root,
    };
    const alike: Partial<Record<MutationType, MutationType>> = {
      margin: "padding",
      size: "padding",
      nudge: "padding",
      color: "font",
      text: "font",
      remove: "insert",
    };
    return (fits[alike[type] ?? type] ?? (() => true))();
  }) as HTMLElement[];
  const target = pick(candidates);
  if (!target) {
    return null;
  }
  const style = getComputedStyle(target);
  const id = state.ids.get(target) ?? -1;
  const change = (property: string, value: string) => {
    target.style.setProperty(property, value);
    return { type, detail: `${property}: ${value} on ${describe(target)}`, target: id };
  };
  switch (type) {
    case "padding": {
      const side = pick(["top", "right", "bottom", "left"])!;
      return change(
        `padding-${side}`,
        `${px(style.getPropertyValue(`padding-${side}`)) + pick([2, 4, 8])!}px`,
      );
    }
    case "margin": {
      const side = pick(["top", "left"])!;
      return change(
        `margin-${side}`,
        `${px(style.getPropertyValue(`margin-${side}`)) + pick([-8, -4, 4, 8])!}px`,
      );
    }
    case "size": {
      const dimension = pick(["width", "height"])!;
      return change(
        dimension,
        `${Math.max(1, px(style.getPropertyValue(dimension)) + pick([-8, 8, 16])!)}px`,
      );
    }
    case "font":
      return change("font-size", `${px(style.fontSize) + 2}px`);
    case "color":
      return change("color", pick(palette.filter((color) => color !== style.color))!);
    case "background":
      return change(
        "background-color",
        pick(palette.filter((color) => color !== style.backgroundColor))!,
      );
    case "nudge":
      if (style.position === "static") {
        target.style.setProperty("position", "relative");
      }
      return change("left", `${px(style.left) + 1}px`);
    case "text": {
      const node = ownText(target)!;
      node.textContent = `${node.textContent ?? ""} more`;
      return { type, detail: `text on ${describe(target)}`, target: id };
    }
    case "insert":
      target.after(target.cloneNode(true));
      return { type, detail: `copy of ${describe(target)}`, target: id };
    case "remove":
      target.remove();
      return { type, detail: `removed ${describe(target)}`, target: id };
  }
};
