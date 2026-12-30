import type { ChildProcess } from "node:child_process";
import { createRequire } from "node:module";

import type {
  Browser,
  BrowserContext,
  BrowserServer,
  BrowserType,
  LaunchOptions,
  Page,
} from "playwright";

import { listProcessFamily } from "./processTree";
import {
  BROWSER_CLOSE_TIMEOUT_MS,
  BROWSER_CONNECT_TIMEOUT_MS,
  BROWSER_KILL_TIMEOUT_MS,
  CONTEXT_CLOSE_TIMEOUT_MS,
} from "./timeouts";

const SIGNAL_HANDLING_OPTIONS = {
  handleSIGINT: false,
  handleSIGTERM: false,
  handleSIGHUP: false,
} satisfies LaunchOptions;

export const newPage = async (context: BrowserContext): Promise<Page> => {
  const page = await context.newPage();
  // tsx's esbuild keepNames wraps functions with __name(), which leaks into
  // page.evaluate sources. Define it so the browser doesn't throw.
  await page.addInitScript({ content: "globalThis.__name ??= (value) => value;" });
  return page;
};

export type BrowserCloseStep = "context" | "browser" | "kill";

export type ManagedBrowser = {
  browser: Browser;
  // Never rejects. Resolves with the steps that ran out of time.
  close: () => Promise<BrowserCloseStep[]>;
};

const KILL_POLL_INTERVAL_MS = 50;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const settlesWithin = async (work: () => Promise<unknown>, timeoutMs: number): Promise<boolean> => {
  let deadlineHandle: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<false>((resolve) => {
    deadlineHandle = setTimeout(() => resolve(false), timeoutMs);
  });
  const settled = Promise.resolve()
    .then(work)
    .then(
      () => true,
      () => true,
    );

  try {
    return await Promise.race([settled, deadline]);
  } finally {
    clearTimeout(deadlineHandle);
  }
};

const hasExited = (child: ChildProcess): boolean =>
  child.exitCode !== null || child.signalCode !== null;

const sendKill = (pid: number): void => {
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    // Already gone.
  }
};

// Playwright starts the browser in its own process group.
const killProcessFamily = async (server: BrowserServer): Promise<boolean> => {
  const child = server.process();
  const pid = child.pid;
  if (pid === undefined) {
    return true;
  }

  if (process.platform === "win32") {
    return settlesWithin(() => server.kill(), BROWSER_KILL_TIMEOUT_MS);
  }

  const deadline = Date.now() + BROWSER_KILL_TIMEOUT_MS;
  for (;;) {
    const family = (await listProcessFamily(pid)) ?? (hasExited(child) ? [] : [pid]);
    if (family.length === 0) {
      return true;
    }
    if (Date.now() >= deadline) {
      return false;
    }

    sendKill(-pid);
    for (const member of family) {
      sendKill(member);
    }
    await sleep(KILL_POLL_INTERVAL_MS);
  }
};

const closeBrowser = async (
  server: BrowserServer,
  browser: Browser | undefined,
): Promise<BrowserCloseStep[]> => {
  const timedOut: BrowserCloseStep[] = [];

  // Stops the story's scripts even if the browser process lingers.
  const contexts = browser?.contexts() ?? [];
  const contextsClosed = await settlesWithin(
    () => Promise.all(contexts.map((context) => context.close())),
    CONTEXT_CLOSE_TIMEOUT_MS,
  );
  if (!contextsClosed) {
    timedOut.push("context");
  }

  if (!(await settlesWithin(() => server.close(), BROWSER_CLOSE_TIMEOUT_MS))) {
    timedOut.push("browser");
  }

  if (!(await killProcessFamily(server))) {
    timedOut.push("kill");
  }

  browser?.close().catch(() => undefined);

  return timedOut;
};

const PLAYWRIGHT_WITH_WEBKIT_SETTINGS = "1.66.1";

const isVersionAtLeast = (version: string, minimum: string): boolean =>
  version.localeCompare(minimum, undefined, { numeric: true }) >= 0;

/**
 * WebKit decodes large images in the background and leaves unfinished ones out of a screenshot, and
 * a page can't tell when a CSS background is decoded. This decodes them during painting instead.
 * An older WebKit doesn't launch with a flag it doesn't know.
 */
export const getWebkitArgs = (playwrightVersion: string): string[] =>
  isVersionAtLeast(playwrightVersion, PLAYWRIGHT_WITH_WEBKIT_SETTINGS)
    ? [`--webkit-settings=${JSON.stringify({ LargeImageAsyncDecodingEnabled: false })}`]
    : [];

/** The CLI runs with the Playwright installed next to it, which can be any version. */
const getPlaywrightVersion = (): string =>
  createRequire(import.meta.url)("playwright/package.json").version;

const getBrowserArgs = (browserType: BrowserType): string[] =>
  browserType.name() === "webkit" ? getWebkitArgs(getPlaywrightVersion()) : [];

// launch() doesn't expose the browser's process, so it couldn't be killed if it never closes.
export const launchBrowser = async (
  browserType: BrowserType,
  options: LaunchOptions = {},
): Promise<ManagedBrowser> => {
  const server = await browserType.launchServer({
    ...SIGNAL_HANDLING_OPTIONS,
    ...options,
    args: [...getBrowserArgs(browserType), ...(options.args ?? [])],
    // Keeps control of the browser off the network.
    host: "127.0.0.1",
  });

  let browser: Browser;
  try {
    browser = await browserType.connect(server.wsEndpoint(), {
      timeout: BROWSER_CONNECT_TIMEOUT_MS,
    });
  } catch (error) {
    await closeBrowser(server, undefined);
    throw error;
  }

  let closing: Promise<BrowserCloseStep[]> | undefined;
  return {
    browser,
    close: () => (closing ??= closeBrowser(server, browser)),
  };
};
