import type { Browser, BrowserContextOptions, ConsoleMessage, Page, Request } from "playwright";

import type { ScreenshotStability } from "@ovr/storybook-compat/parameters";

import { isAllowedUrl, toProxyBypass } from "./allowedHosts";
import type { CaptureStrategy } from "./captureStrategies";
import { settlePage, type NetworkActivity } from "./settle";
import { BOOT_TIMEOUT_MS, SETTLE_TIMEOUT_MS } from "./timeouts";

const DEFAULT_VIEWPORT_HEIGHT = 800;

export type CaptureViewport = {
  width: number;
  height: number;
  fullPage: boolean;
};

export const getCaptureViewport = (
  viewportWidth: number,
  viewportHeight: number,
): CaptureViewport => {
  const fullPage = viewportHeight === 0;

  return {
    width: viewportWidth,
    height: fullPage ? DEFAULT_VIEWPORT_HEIGHT : viewportHeight,
    fullPage,
  };
};

const UNREACHABLE_PROXY = "http://127.0.0.1:9";

// Blocks other hosts with a proxy that refuses every connection. Blocking them with page.route
// would make Playwright report a request a service worker answers, like an msw mock, only once
// it has a response, so settling would not wait for it. Firefox can't exclude a single port from
// the proxy, so other localhost ports stay reachable there.
export const blockExternalRequests = (
  browser: Browser,
  origin: string,
  allowlist: readonly string[] | null,
): Pick<BrowserContextOptions, "proxy"> => {
  if (allowlist === null) {
    return {};
  }

  const { host, hostname } = new URL(origin);
  const browserName = browser.browserType().name();
  const target = browserName === "firefox" ? [hostname] : ["<-loopback>", host];
  const bypass = [...target, ...toProxyBypass(browserName, allowlist)].join(",");

  return { proxy: { server: UNREACHABLE_PROXY, bypass } };
};

export type BlockedHosts = {
  // Hosts blocked since the last call.
  take: () => string[];
  dispose: () => void;
};

// A blocked request only fails with a generic network error, so report the host of any failed
// request that isn't allowed.
export const trackBlockedHosts = (
  page: Page,
  origin: string,
  allowlist: readonly string[] | null,
): BlockedHosts => {
  if (allowlist === null) {
    return { take: () => [], dispose: () => {} };
  }

  const { host: originHost } = new URL(origin);
  const context = page.context();
  let blocked = new Set<string>();

  const onRequestFailed = (request: Request) => {
    const url = new URL(request.url());
    if (
      url.protocol.startsWith("http") &&
      url.host !== originHost &&
      !isAllowedUrl(url, allowlist)
    ) {
      blocked.add(url.host);
    }
  };

  // The context also sees requests a service worker makes.
  context.on("requestfailed", onRequestFailed);

  return {
    take: () => {
      const hosts = [...blocked].sort();
      blocked = new Set();
      return hosts;
    },
    dispose: () => context.off("requestfailed", onRequestFailed),
  };
};

const MAX_LOGS_PER_SOURCE = 1000;
const MAX_LOG_MESSAGE_LENGTH = 10_000;

export type PageLog = { level: string; message: string };

type PageLogSource = "console" | "pageerror";

export type TakenPageLogs = { logs: PageLog[]; dropped: number; hasPageError: boolean };

export type PageLogs = {
  take: () => TakenPageLogs;
  dispose: () => void;
};

export const toLogMessage = (message: string): string =>
  message.replaceAll("\0", "").slice(0, MAX_LOG_MESSAGE_LENGTH);

export const trackPageLogs = (page: Page): PageLogs => {
  let logs: PageLog[] = [];
  let counts = { console: 0, pageerror: 0 };

  const record = (source: PageLogSource, { level, message }: PageLog) => {
    counts[source] += 1;
    if (counts[source] <= MAX_LOGS_PER_SOURCE) {
      logs.push({ level, message: toLogMessage(message) });
    }
  };

  const onConsole = (message: ConsoleMessage) =>
    record("console", { level: message.type(), message: message.text() });
  const onPageError = (error: Error) =>
    record("pageerror", { level: "error", message: error.message });

  page.on("console", onConsole);
  page.on("pageerror", onPageError);

  return {
    take: () => {
      const taken = {
        logs,
        dropped: counts.console + counts.pageerror - logs.length,
        hasPageError: counts.pageerror > 0,
      };
      logs = [];
      counts = { console: 0, pageerror: 0 };
      return taken;
    },
    dispose: () => {
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
    },
  };
};

// A lazy image below the viewport would otherwise load partway through a full-page screenshot.
const loadLazyResourcesEagerly = (): void => {
  const lazySelector = 'img[loading="lazy"], iframe[loading="lazy"]';

  const makeEager = (node: Node) => {
    if (!(node instanceof Element)) {
      return;
    }
    if (node.matches(lazySelector)) {
      node.setAttribute("loading", "eager");
    }
    for (const element of node.querySelectorAll(lazySelector)) {
      element.setAttribute("loading", "eager");
    }
  };

  new MutationObserver((records) => {
    for (const record of records) {
      makeEager(record.target);
      for (const added of record.addedNodes) {
        makeEager(added);
      }
    }
  }).observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["loading"],
  });
};

export const disableLazyLoading = async (page: Page): Promise<void> => {
  await page.addInitScript(loadLazyResourcesEagerly);
};

export const bootTargetPage = async (
  page: Page,
  origin: string,
  strategy: CaptureStrategy,
): Promise<void> => {
  await page.goto(`${origin}/${strategy.entryPath}`, { waitUntil: "load" });
  await strategy.waitForBoot(page, BOOT_TIMEOUT_MS);
};

const COLLECT_GARBAGE = "__ovrCollectGarbage";

// For forgetEarlierImages. HeapProfiler.collectGarbage over CDP also drops compiled code, so every
// reload would compile the bundle again.
export const CHROMIUM_COLLECT_GARBAGE_ARG = `--js-flags=--expose-gc-as=${COLLECT_GARBAGE}`;

// Chromium can show a larger srcset candidate an earlier document left in memory, until a garbage
// collection drops it. Does nothing in a browser launched without CHROMIUM_COLLECT_GARBAGE_ARG.
export const forgetEarlierImages = async (page: Page): Promise<void> => {
  await page.evaluate(async (name) => {
    const collectGarbage: ((options: object) => Promise<void>) | undefined = Reflect.get(
      globalThis,
      name,
    );
    await collectGarbage?.({ type: "major", execution: "async" });
  }, COLLECT_GARBAGE);
};

// Holds across navigations, so call it before the target loads.
export const emulateReducedMotion = (page: Page, reducedMotion: boolean): Promise<void> =>
  page.emulateMedia({ reducedMotion: reducedMotion ? "reduce" : "no-preference" });

export const takeScreenshot = (page: Page, fullPage: boolean): Promise<Buffer> =>
  page.screenshot({ fullPage, animations: "disabled" });

/**
 * Playwright finishes running animations for the screenshot, which can start loading an image or
 * font, like a background image in the last keyframe. The screenshot is retaken once it's loaded.
 * Other requests, like polling, don't count, because the page moves on while they're waited for.
 */
const takeSettledScreenshot = async (
  page: Page,
  activity: NetworkActivity,
  fullPage: boolean,
): Promise<Buffer> => {
  const requestCount = activity.imageAndFontRequestCount();
  const image = await takeScreenshot(page, fullPage);
  if (activity.imageAndFontRequestCount() === requestCount) {
    return image;
  }

  await settlePage(page, activity, Math.min(activity.abandonAfterMs, SETTLE_TIMEOUT_MS));
  return takeScreenshot(page, fullPage);
};

const STABILITY_INTERVAL_MS = 250;
export const MAX_STABILITY_SCREENSHOTS = 6;

// settlePage watches the DOM, so it misses anything that repaints without changing it.
const mayRepaintOnItsOwn = (): boolean => {
  if (document.querySelector("canvas, video, iframe, embed, object, animate, animateTransform")) {
    return true;
  }
  return Array.from(document.querySelectorAll("*")).some((element) => element.shadowRoot);
};

// Retakes the screenshot until two in a row match, like Playwright's toHaveScreenshot.
export const takeStableScreenshot = async (
  page: Page,
  activity: NetworkActivity,
  fullPage: boolean,
  stability: ScreenshotStability,
): Promise<{ image: Buffer; stable: boolean }> => {
  let image = await takeSettledScreenshot(page, activity, fullPage);
  if (stability === "off" || (stability === "auto" && !(await page.evaluate(mayRepaintOnItsOwn)))) {
    return { image, stable: true };
  }

  for (let taken = 1; taken < MAX_STABILITY_SCREENSHOTS; taken++) {
    await page.waitForTimeout(STABILITY_INTERVAL_MS);
    const next = await takeScreenshot(page, fullPage);
    if (next.equals(image)) {
      return { image, stable: true };
    }
    image = next;
  }
  return { image, stable: false };
};
