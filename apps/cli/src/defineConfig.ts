export type Viewport = {
  name: string;
  browser?: "chromium" | "firefox" | "webkit";
  width: number;
  /** Omit to capture the full page height instead of a fixed crop. */
  height?: number;
};

export type OvrConfig = {
  /** OVR server URL. Overridden by a command's `--server-url` flag. */
  serverUrl?: string;
  /**
   * ID of the project to upload to, from the project's URL. Needed with an organization API key.
   * Overridden by `--project`.
   */
  project?: string;
  /** Every viewport available, named or not. */
  viewports?: readonly Viewport[];
  /**
   * Names from `viewports` captured automatically for every story.
   * Omit to default to every named viewport. Unnamed viewports are
   * always opt-in only (they can't be referenced here or by a story).
   */
  defaultViewports?: readonly string[];
  /** How snapshots are compared with their baselines. */
  diff?: DiffConfig;
  /** @deprecated Use `diff.threshold`. */
  diffThreshold?: number;
  /**
   * Milliseconds to wait before each screenshot, up to 30000. Override per
   * story via `parameters.ovr.waitForTimeout`.
   * @default 0
   */
  waitForTimeout?: number;
  /**
   * Blocks requests outside the Storybook build. `{ allow: [...] }` lets the
   * listed hosts through, e.g. `images.example.com` or `*.example.com`.
   * Override per story via `parameters.ovr.blockExternalRequests`.
   * @default false
   */
  blockExternalRequests?: BlockExternalRequests;
  /**
   * When to retake a screenshot until two in a row match, so an animation
   * isn't caught mid-frame. `"auto"` does it for stories with a canvas, video,
   * iframe, SVG animation or shadow DOM. Override per story via
   * `parameters.ovr.screenshotStability`.
   * @default "auto"
   */
  screenshotStability?: ScreenshotStability;
  /**
   * Captures pages with `prefers-reduced-motion: reduce`. Override per story
   * via `parameters.ovr.reducedMotion`.
   * @default false
   */
  reducedMotion?: boolean;
  /**
   * Image pixels per CSS pixel, from 1 to 3.
   * @default 1
   */
  deviceScaleFactor?: number;
  /**
   * Uploads the file each story is in, to show on the snapshot page.
   * @default true
   */
  uploadCode?: boolean;
  /** Options for `upload storybook --only-affected`. */
  onlyAffected?: OnlyAffectedConfig;
};

export type BlockExternalRequests = boolean | { allow: string[] };

export type ScreenshotStability = "auto" | "always" | "off";

export type DiffHighlight = "exact" | "smart";

export type DiffConfig = {
  /**
   * Fraction of pixels that may differ (0, 1] before a snapshot needs review.
   * Override per story via `parameters.ovr.diff.threshold`.
   * @default 0.05
   */
  threshold?: number;
  /**
   * How diff images mark what changed. Override per story via
   * `parameters.ovr.diff.highlight`.
   * @default "smart"
   */
  highlight?: DiffHighlight;
};

export type StoryDiffParameters = {
  /** Replaces the config's `diff.threshold` for this story only. */
  threshold?: number;
  /** Replaces the config's `diff.highlight` for this story only. */
  highlight?: DiffHighlight;
};

export type OnlyAffectedConfig = {
  /** Globs of files that affect every story when they change, e.g. a static folder. */
  externals?: string[];
  /** Globs of files that never affect a story. */
  untraced?: string[];
  /**
   * Folders Storybook serves as static files, relative to the directory the CLI runs in.
   * A change in one affects every story. Omit to read `staticDirs` from the Storybook main config.
   */
  staticDirs?: string[];
  /**
   * The git ref of the main branch to find the merge base with.
   * @default "origin/<the project's main branch>"
   */
  mainRef?: string;
};

/** Per-story override, set via Storybook `parameters.ovr` on a story or its `meta`. */
export type OvrStoryParameters = {
  /**
   * Replaces (not merges with) the config's default viewport list for this
   * story only. String entries reference a `name` from this config's
   * `viewports` list (default or not); object entries
   * `{ browser?, width, height? }` define a one-off viewport inline.
   */
  viewports?: (string | Omit<Viewport, "name">)[];
  /** Diff settings for this story only. */
  diff?: StoryDiffParameters;
  /** @deprecated Use `diff.threshold`. */
  diffThreshold?: number;
  /** Replaces the config's `waitForTimeout` for this story only. */
  waitForTimeout?: number;
  /** Replaces the config's `blockExternalRequests` for this story only. */
  blockExternalRequests?: BlockExternalRequests;
  /** Replaces the config's `screenshotStability` for this story only. */
  screenshotStability?: ScreenshotStability;
  /** Replaces the config's `reducedMotion` for this story only. */
  reducedMotion?: boolean;
  /** Skips this story — listed on the build as skipped, never captured, baselines kept. */
  skip?: boolean;
};

type ViewportName<V extends readonly Viewport[]> = Extract<V[number]["name"], string>;

/** `viewports` must be an inline array literal — assigning it to a variable first loses the name types `defaultViewports` is checked against. */
// eslint-disable-next-line eslint-js/no-restricted-syntax
export const defineConfig = <const V extends readonly Viewport[] = []>(config: {
  /** OVR server URL. Overridden by a command's `--server-url` flag. */
  serverUrl?: string;
  /** Every viewport available, named or not. */
  viewports?: V;
  /**
   * Names from `viewports` captured automatically for every story.
   * Omit to default to every named viewport. Unnamed viewports are
   * always opt-in only (they can't be referenced here or by a story).
   */
  defaultViewports?: ViewportName<V>[];
  /** How snapshots are compared with their baselines. */
  diff?: DiffConfig;
  /** @deprecated Use `diff.threshold`. */
  diffThreshold?: number;
  /**
   * Milliseconds to wait before each screenshot, up to 30000. Override per
   * story via `parameters.ovr.waitForTimeout`.
   * @default 0
   */
  waitForTimeout?: number;
  /**
   * Blocks requests outside the Storybook build. `{ allow: [...] }` lets the
   * listed hosts through, e.g. `images.example.com` or `*.example.com`.
   * Override per story via `parameters.ovr.blockExternalRequests`.
   * @default false
   */
  blockExternalRequests?: BlockExternalRequests;
  /**
   * When to retake a screenshot until two in a row match, so an animation
   * isn't caught mid-frame. `"auto"` does it for stories with a canvas, video,
   * iframe, SVG animation or shadow DOM. Override per story via
   * `parameters.ovr.screenshotStability`.
   * @default "auto"
   */
  screenshotStability?: ScreenshotStability;
  /**
   * Captures pages with `prefers-reduced-motion: reduce`. Override per story
   * via `parameters.ovr.reducedMotion`.
   * @default false
   */
  reducedMotion?: boolean;
  /**
   * Image pixels per CSS pixel, from 1 to 3.
   * @default 1
   */
  deviceScaleFactor?: number;
  /**
   * Uploads the file each story is in, to show on the snapshot page.
   * @default true
   */
  uploadCode?: boolean;
  /** Options for `upload storybook --only-affected`. */
  onlyAffected?: OnlyAffectedConfig;
}): OvrConfig => config;
