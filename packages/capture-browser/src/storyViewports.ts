import { chromium, type LaunchOptions } from "playwright";

import {
  MAX_WAIT_FOR_TIMEOUT_MS,
  blockExternalRequestsSchema,
  diffHighlightSchema,
  reducedMotionSchema,
  screenshotStabilitySchema,
  toExternalRequestAllowlist,
  type DiffHighlight,
  type OvrStoryParameterViewport,
  type OvrStoryParameters,
  type ScreenshotStability,
} from "@ovr/storybook-compat/parameters";

import { launchBrowser, newPage, type ManagedBrowser } from "./browser";
import { blockExternalRequests } from "./page";
import { startStaticProxy } from "./staticProxy";
import { BOOT_TIMEOUT_MS } from "./timeouts";

export type NamedViewport = {
  name?: string;
  browser: string;
  viewportWidth: number;
  viewportHeight?: number;
  default?: boolean;
};

type OverrideReadResult = {
  entries: [string, OvrStoryParameters][];
  failures: [storyId: string, message: string][];
};

const readOvrOverrides = async (targetIds: string[]): Promise<OverrideReadResult> => {
  const preview = globalThis.__STORYBOOK_PREVIEW__;
  if (!preview) {
    return { entries: [], failures: [] };
  }

  await preview.storeInitializationPromise;

  const entries: [string, OvrStoryParameters][] = [];
  const failures: [string, string][] = [];
  for (const storyId of targetIds) {
    try {
      const story = await preview.loadStory({ storyId });
      const ovr = story?.parameters?.ovr as OvrStoryParameters | undefined;
      if (ovr) {
        entries.push([storyId, ovr]);
      }
    } catch (error) {
      failures.push([storyId, error instanceof Error ? error.message : String(error)]);
    }
  }

  return { entries, failures };
};

export type StoryParameterOverrides = {
  overrides: Map<string, OvrStoryParameters>;
  failures: Map<string, string>;
};

type ViewportNameFields = Pick<NamedViewport, "name" | "viewportWidth" | "viewportHeight">;

export const toViewportName = (viewport: ViewportNameFields): string =>
  viewport.name ?? `${viewport.viewportWidth}x${viewport.viewportHeight || "auto"}`;

export const readStoryParameterOverrides = async (
  bundleDir: string,
  targetIds: string[],
  launchOptions: LaunchOptions = {},
  allowlist: string[] | null = null,
): Promise<StoryParameterOverrides> => {
  const proxy = await startStaticProxy(bundleDir);
  let managed: ManagedBrowser;
  try {
    managed = await launchBrowser(chromium, {
      args: ["--disable-dev-shm-usage"],
      ...launchOptions,
    });
  } catch (error) {
    proxy.close();
    throw error;
  }
  const { browser } = managed;

  try {
    const context = await browser.newContext(
      blockExternalRequests(browser, proxy.origin, allowlist),
    );
    const page = await newPage(context);

    await page.goto(`${proxy.origin}/iframe.html`, { waitUntil: "load" });
    await page.waitForFunction(
      () => Boolean(globalThis.__STORYBOOK_PREVIEW__?.storeInitializationPromise),
      undefined,
      { timeout: BOOT_TIMEOUT_MS },
    );

    const { entries, failures } = await page.evaluate(readOvrOverrides, targetIds);
    return { overrides: new Map(entries), failures: new Map(failures) };
  } finally {
    await managed.close();
    proxy.close();
  }
};

export const resolveTargetViewports = (
  catalog: NamedViewport[],
  override: OvrStoryParameterViewport[] | undefined,
): NamedViewport[] => {
  if (!override || override.length === 0) {
    return catalog.filter((viewport) => viewport.default !== false);
  }

  return override.map((entry) => {
    if (typeof entry === "string") {
      const match = catalog.find((viewport) => viewport.name === entry);
      if (!match) {
        throw new Error(`Unknown viewport "${entry}" referenced in story parameters`);
      }
      return match;
    }

    return {
      browser: entry.browser ?? "chromium",
      viewportWidth: entry.width,
      viewportHeight: entry.height,
    };
  });
};

// `diff.threshold` wins over the deprecated `diffThreshold`. A value outside [0, 1] falls back
// to the build default, like the other unvalidated story parameters.
export const resolveTargetDiffThreshold = (
  buildDefault: number,
  override: OvrStoryParameters | undefined,
): number => {
  const threshold = override?.diff?.threshold ?? override?.diffThreshold;
  return typeof threshold === "number" && threshold >= 0 && threshold <= 1
    ? threshold
    : buildDefault;
};

// Null leaves the snapshot on the organization's setting.
export const resolveTargetDiffHighlight = (
  buildDefault: DiffHighlight | null,
  override: OvrStoryParameters | undefined,
): DiffHighlight | null => {
  const highlight = diffHighlightSchema.safeParse(override?.diff?.highlight);
  return highlight.success ? highlight.data : buildDefault;
};

// Story parameters aren't validated at upload, so a bad value falls back to the build
// default and an out-of-range one is clamped rather than failing the whole build.
export const resolveTargetWaitForTimeout = (
  buildDefault: number,
  override: OvrStoryParameters | undefined,
): number => {
  const waitForTimeout = override?.waitForTimeout;
  if (typeof waitForTimeout !== "number" || !Number.isFinite(waitForTimeout)) {
    return buildDefault;
  }
  return Math.min(Math.max(Math.round(waitForTimeout), 0), MAX_WAIT_FOR_TIMEOUT_MS);
};

export const resolveTargetExternalRequestAllowlist = (
  buildDefault: string[] | null,
  override: OvrStoryParameters | undefined,
): string[] | null => {
  const blockExternalRequests = blockExternalRequestsSchema.safeParse(
    override?.blockExternalRequests,
  );
  return blockExternalRequests.success
    ? toExternalRequestAllowlist(blockExternalRequests.data)
    : buildDefault;
};

export const resolveTargetScreenshotStability = (
  buildDefault: ScreenshotStability,
  override: OvrStoryParameters | undefined,
): ScreenshotStability => {
  const screenshotStability = screenshotStabilitySchema.safeParse(override?.screenshotStability);
  return screenshotStability.success ? screenshotStability.data : buildDefault;
};

export const resolveTargetReducedMotion = (
  buildDefault: boolean,
  override: OvrStoryParameters | undefined,
): boolean => {
  const reducedMotion = reducedMotionSchema.safeParse(override?.reducedMotion);
  return reducedMotion.success ? reducedMotion.data : buildDefault;
};
