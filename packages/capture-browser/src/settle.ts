import type { Page, Request } from "playwright";

import {
  DOM_QUIET_WINDOW_MS,
  DOM_SETTLE_TIMEOUT_MS,
  NETWORK_QUIET_WINDOW_MS,
  REQUEST_TIMEOUT_MS,
} from "./timeouts";

const MIN_PAINT_BUDGET_MS = 250;

export type AbandonedRequests = {
  // Requests given up on since the last call.
  take: () => string[];
};

export type NetworkActivity = {
  // How long a request or image can stay pending before it's given up on.
  abandonAfterMs: number;
  whenQuiet: (quietWindowMs: number, timeoutMs: number) => Promise<boolean>;
  requestCount: () => number;
  imageAndFontRequestCount: () => number;
  abandoned: AbandonedRequests;
  dispose: () => void;
};

type DocumentWatch = { observer: MutationObserver; lastMutationAt: number };

type LoadingImage = { src: string; since: number };

declare global {
  var __OVR_DOCUMENT_WATCH__: DocumentWatch | undefined;
  var __OVR_LOADING_IMAGES__: WeakMap<HTMLImageElement, LoadingImage> | undefined;
  var __OVR_ABANDONED_IMAGE_SRCS__: Set<string> | undefined;
}

const isImageOrFont = (request: Request): boolean =>
  request.resourceType() === "image" || request.resourceType() === "font";

const isSameImage = (a: Request, b: Request): boolean =>
  a.resourceType() === "image" &&
  a.url() === b.url() &&
  a.serviceWorker() === null &&
  b.serviceWorker() === null &&
  a.frame() === b.frame();

export const trackNetworkActivity = (
  page: Page,
  abandonAfterMs = REQUEST_TIMEOUT_MS,
): NetworkActivity => {
  const pending = new Map<Request, ReturnType<typeof setTimeout>>();
  const listeners = new Set<() => void>();
  let requestCount = 0;
  let imageAndFontRequestCount = 0;
  let abandoned = new Set<string>();

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const remove = (request: Request) => {
    const abandon = pending.get(request);
    if (abandon === undefined) {
      return;
    }
    clearTimeout(abandon);
    pending.delete(request);
    notify();
  };

  // A request still pending after abandonAfterMs is treated as abandoned, so one response that
  // never arrives cannot stall every later snapshot on this page.
  const add = (request: Request) => {
    requestCount += 1;
    if (isImageOrFont(request)) {
      imageAndFontRequestCount += 1;
    }
    pending.set(
      request,
      setTimeout(() => {
        abandoned.add(request.url());
        remove(request);
      }, abandonAfterMs),
    );
    notify();
  };

  // Chromium can replace an image request with another for the same image and never report the
  // first one finished, so the one that finishes settles any earlier one still pending.
  const finish = (request: Request) => {
    if (request.resourceType() === "image") {
      for (const earlier of pending.keys()) {
        if (earlier === request) {
          break;
        }
        if (isSameImage(earlier, request)) {
          remove(earlier);
        }
      }
    }
    remove(request);
  };

  page.on("request", add);
  page.on("requestfinished", finish);
  page.on("requestfailed", remove);

  return {
    abandonAfterMs,
    whenQuiet: (quietWindowMs, timeoutMs) =>
      new Promise((resolve) => {
        let quietTimer: ReturnType<typeof setTimeout> | undefined;

        const finish = (quiet: boolean) => {
          clearTimeout(quietTimer);
          clearTimeout(expiry);
          listeners.delete(onChange);
          resolve(quiet);
        };

        const onChange = () => {
          clearTimeout(quietTimer);
          if (pending.size === 0) {
            quietTimer = setTimeout(() => finish(true), quietWindowMs);
          }
        };

        const expiry = setTimeout(() => finish(false), timeoutMs);

        listeners.add(onChange);
        onChange();
      }),
    requestCount: () => requestCount,
    imageAndFontRequestCount: () => imageAndFontRequestCount,
    abandoned: {
      take: () => {
        const urls = [...abandoned].sort();
        abandoned = new Set();
        return urls;
      },
    },
    dispose: () => {
      page.off("request", add);
      page.off("requestfinished", finish);
      page.off("requestfailed", remove);
      for (const abandon of pending.values()) {
        clearTimeout(abandon);
      }
      pending.clear();
      listeners.clear();
    },
  };
};

type WaitForPaintOptions = { timeoutMs: number };

const waitForPaint = ({ timeoutMs }: WaitForPaintOptions): Promise<boolean> => {
  const elapsed = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  const nextPaint = () =>
    new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );

  // document.fonts.ready only resolves once the document itself has loaded, so a
  // request that never finishes would otherwise hold back every paint.
  const fonts = Promise.resolve(document.fonts?.ready).then(
    () => undefined,
    () => undefined,
  );

  return Promise.race([
    Promise.race([fonts, elapsed(timeoutMs / 2)])
      .then(nextPaint)
      .then(() => true),
    elapsed(timeoutMs).then(() => false),
  ]);
};

const watchDocument = (): void => {
  globalThis.__OVR_DOCUMENT_WATCH__?.observer.disconnect();

  const watch: DocumentWatch = {
    observer: new MutationObserver(() => {
      watch.lastMutationAt = performance.now();
    }),
    lastMutationAt: performance.now(),
  };

  watch.observer.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  globalThis.__OVR_DOCUMENT_WATCH__ = watch;

  // Starts the clock on images already loading, so one that never finishes is given up on in time.
  const loadingSince = (globalThis.__OVR_LOADING_IMAGES__ ??= new WeakMap());
  for (const image of document.images) {
    if (!image.complete && loadingSince.get(image)?.src !== image.currentSrc) {
      loadingSince.set(image, { src: image.currentSrc, since: watch.lastMutationAt });
    }
  }
};

const unwatchDocument = (): void => {
  globalThis.__OVR_DOCUMENT_WATCH__?.observer.disconnect();
  globalThis.__OVR_DOCUMENT_WATCH__ = undefined;
};

// Waits for every image to load and decode, and for fonts to load. An image can still be loading
// after the network goes quiet, because the browser hasn't sent its request yet or hasn't handled
// the response yet, so it's waited for here rather than left to the network tracker.
type WaitForImagesAndFontsArgs = { timeoutMs: number; abandonAfterMs: number };

const waitForImagesAndFonts = ({
  timeoutMs,
  abandonAfterMs,
}: WaitForImagesAndFontsArgs): Promise<boolean> => {
  const elapsed = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
  const now = performance.now();

  // Like a stuck request, an image still loading after abandonAfterMs is given up on, so it cannot
  // stall every later snapshot on this page.
  const loadingSince = (globalThis.__OVR_LOADING_IMAGES__ ??= new WeakMap());
  // Images given up on, so later stories that show the same one don't wait for it again.
  const abandonedSrcs = (globalThis.__OVR_ABANDONED_IMAGE_SRCS__ ??= new Set());
  const urlOf = (image: HTMLImageElement) => image.currentSrc || image.src;
  const isAbandoned = (image: HTMLImageElement) => {
    if (abandonedSrcs.has(urlOf(image))) {
      return true;
    }
    const loading = loadingSince.get(image);
    if (loading?.src !== image.currentSrc) {
      loadingSince.set(image, { src: image.currentSrc, since: now });
      return false;
    }
    if (now - loading.since < abandonAfterMs) {
      return false;
    }
    abandonedSrcs.add(urlOf(image));
    return true;
  };

  const loaded = (image: HTMLImageElement) =>
    new Promise<void>((resolve) => {
      image.addEventListener("load", () => resolve(), { once: true });
      image.addEventListener("error", () => resolve(), { once: true });
      const since = loadingSince.get(image)?.since ?? now;
      setTimeout(
        () => {
          if (!image.complete) {
            abandonedSrcs.add(urlOf(image));
          }
          resolve();
        },
        Math.max(since + abandonAfterMs - now, 0),
      );
    });

  // Capture makes lazy images eager with disableLazyLoading, so this only skips them on a page
  // without it, where one outside the viewport would never load.
  const images = Array.from(document.images)
    .filter((image) => image.complete || (image.loading !== "lazy" && !isAbandoned(image)))
    .map((image) =>
      (image.complete ? Promise.resolve() : loaded(image))
        .then(() => (image.complete ? image.decode() : undefined))
        .catch(() => undefined),
    );

  const fonts = Promise.resolve(
    document.fonts?.status === "loading" ? document.fonts.ready : undefined,
  ).catch(() => undefined);

  return Promise.race([
    Promise.all([...images, fonts]).then(() => true),
    elapsed(timeoutMs).then(() => false),
  ]);
};

type WaitForQuietDomArgs = { quietWindowMs: number; timeoutMs: number };

const waitForQuietDom = async ({
  quietWindowMs,
  timeoutMs,
}: WaitForQuietDomArgs): Promise<boolean> => {
  const deadline = performance.now() + timeoutMs;
  const remaining = () => deadline - performance.now();
  const elapsed = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  // The watch is gone if the page navigated, which counts as a change.
  const lastMutationAt = () =>
    globalThis.__OVR_DOCUMENT_WATCH__?.lastMutationAt ?? performance.now();

  let quietFor = performance.now() - lastMutationAt();
  while (quietFor < quietWindowMs) {
    if (remaining() <= 0) {
      return false;
    }
    await elapsed(Math.min(quietWindowMs - quietFor, remaining()));
    quietFor = performance.now() - lastMutationAt();
  }
  return true;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Rendering can come in waves, so the network, images, and DOM have to be quiet in the same pass.
// A DOM that never stops changing, like an endless animation, is only watched for a while, but its
// requests and images are still waited for. Resolves with whether everything, the DOM included,
// went quiet.
const waitForQuietPage = async (
  page: Page,
  activity: NetworkActivity,
  deadline: number,
): Promise<boolean> => {
  let watchDom = true;

  for (;;) {
    const quiet = await activity.whenQuiet(NETWORK_QUIET_WINDOW_MS, deadline - Date.now());
    if (!quiet) {
      return false;
    }

    const requestCount = activity.requestCount();
    const mutationsBefore = await page.evaluate(
      () => globalThis.__OVR_DOCUMENT_WATCH__?.lastMutationAt,
    );

    const loaded = await page.evaluate(waitForImagesAndFonts, {
      timeoutMs: deadline - Date.now(),
      abandonAfterMs: activity.abandonAfterMs,
    });
    if (!loaded) {
      return false;
    }

    let domChanged = false;
    if (watchDom) {
      const domQuiet = await page.evaluate(waitForQuietDom, {
        quietWindowMs: DOM_QUIET_WINDOW_MS,
        timeoutMs: Math.max(Math.min(deadline - Date.now(), DOM_SETTLE_TIMEOUT_MS), 0),
      });
      if (!domQuiet) {
        if (Date.now() >= deadline) {
          return false;
        }
        watchDom = false;
        continue;
      }
      // The DOM changed while images loaded, so there may be new ones.
      domChanged =
        (await page.evaluate(() => globalThis.__OVR_DOCUMENT_WATCH__?.lastMutationAt)) !==
        mutationsBefore;
    } else {
      // Gives the render a moment to start any requests it has left.
      await sleep(Math.min(DOM_QUIET_WINDOW_MS, Math.max(deadline - Date.now(), 0)));
    }

    if (activity.requestCount() === requestCount && !domChanged) {
      return watchDom;
    }
  }
};

export const settlePage = async (
  page: Page,
  activity: NetworkActivity,
  timeoutMs: number,
): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs;

  await page.evaluate(watchDocument);

  try {
    const quiet = await waitForQuietPage(page, activity, deadline);

    const painted = await page.evaluate(waitForPaint, {
      timeoutMs: Math.max(deadline - Date.now(), MIN_PAINT_BUDGET_MS),
    });

    return quiet && painted;
  } finally {
    await page.evaluate(unwatchDocument).catch(() => undefined);
  }
};
