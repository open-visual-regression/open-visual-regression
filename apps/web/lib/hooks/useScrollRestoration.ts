"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { z } from "zod";

import { useScrollPositionStore } from "@/lib/stores/scrollPositionStore";

const SCROLL_ID_ATTRIBUTE = "data-scroll-restoration-id";
const CONTAINER_SELECTOR = `[${SCROLL_ID_ATTRIBUTE}]`;
const HISTORY_ENTRY_KEY = "__ovrScrollKey";

const RESTORE_TIMEOUT_MS = 1_500;
const RESTORE_SETTLE_MS = 300;
const GESTURE_WINDOW_MS = 600;

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

// `__NA` marks an entry the App Router has committed. Loose, so writing our key
// back does not strip Next's own internals from the entry.
const historyStateSchema = z.looseObject({
  __NA: z.literal(true),
  [HISTORY_ENTRY_KEY]: z.string().optional(),
});

// Keyed per entry rather than per URL, so a fresh navigation has nothing stored
// and starts at the top.
const getHistoryEntryKey = (): string | null => {
  const state = historyStateSchema.safeParse(window.history.state);
  if (!state.success) {
    return null;
  }
  if (state.data[HISTORY_ENTRY_KEY]) {
    return state.data[HISTORY_ENTRY_KEY];
  }

  const key = crypto.randomUUID();
  window.history.replaceState({ ...state.data, [HISTORY_ENTRY_KEY]: key }, "");
  return key;
};

/** Restores scroll for containers marked with `data-scroll-restoration-id`. */
export const useScrollRestoration = () => {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  const restoringRef = useRef(new Map<Element, () => void>());
  // Restoring on the first render could only happen after hydration, so after
  // the first paint. Traversals only.
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    // The router scrolls these containers too, via `scrollIntoView()` on the
    // committed segment, including on the way out of a page — so only save
    // scrolling we can attribute to the user.
    let lastGestureAt = Number.NEGATIVE_INFINITY;
    let isPointerDown = false;

    const onGesture = () => {
      lastGestureAt = performance.now();
    };
    // Pressing a link ends the gesture; its navigation scroll lands just after.
    const onPointerDown = () => {
      isPointerDown = true;
      lastGestureAt = Number.NEGATIVE_INFINITY;
    };
    const onPointerUp = () => {
      isPointerDown = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      lastGestureAt = SCROLL_KEYS.has(event.key) ? performance.now() : Number.NEGATIVE_INFINITY;
    };

    const onScroll = (event: Event) => {
      const isUserScrolling =
        isPointerDown || performance.now() - lastGestureAt < GESTURE_WINDOW_MS;
      const container = event.target;
      if (!isUserScrolling || !(container instanceof Element)) {
        return;
      }

      const id = container.getAttribute(SCROLL_ID_ATTRIBUTE);
      const entryKey = id && !restoringRef.current.has(container) ? getHistoryEntryKey() : null;
      if (id && entryKey) {
        useScrollPositionStore.getState().save(entryKey, id, container.scrollTop);
      }
    };

    // `scroll` does not bubble, so capture stands in for a listener per container.
    const options = { capture: true, passive: true } as const;
    document.addEventListener("scroll", onScroll, options);
    document.addEventListener("wheel", onGesture, options);
    document.addEventListener("touchmove", onGesture, options);
    document.addEventListener("pointerdown", onPointerDown, options);
    document.addEventListener("pointerup", onPointerUp, options);
    document.addEventListener("keydown", onKeyDown, options);

    // Scrolling before hydration happened with no listener to see it. Nothing but
    // the user scrolls these containers before the app mounts, so keep it.
    const entryKey = getHistoryEntryKey();
    if (entryKey) {
      for (const container of document.querySelectorAll(CONTAINER_SELECTOR)) {
        const id = container.getAttribute(SCROLL_ID_ATTRIBUTE);
        if (id && container.scrollTop > 0) {
          useScrollPositionStore.getState().save(entryKey, id, container.scrollTop);
        }
      }
    }

    return () => {
      document.removeEventListener("scroll", onScroll, options);
      document.removeEventListener("wheel", onGesture, options);
      document.removeEventListener("touchmove", onGesture, options);
      document.removeEventListener("pointerdown", onPointerDown, options);
      document.removeEventListener("pointerup", onPointerUp, options);
      document.removeEventListener("keydown", onKeyDown, options);
    };
  }, []);

  // Waits out content that is still arriving, then holds the offset briefly in
  // case the router scrolls a commit later. All before paint, so none of it shows.
  const restoreContainer = useCallback((container: Element, top: number) => {
    restoringRef.current.get(container)?.();

    let frame = 0;
    let lastScrollHeight = container.scrollHeight;
    let growthDeadline = performance.now() + RESTORE_TIMEOUT_MS;
    let reachedAt: number | null = null;

    const stop = () => {
      window.cancelAnimationFrame(frame);
      container.removeEventListener("wheel", stop);
      container.removeEventListener("touchstart", stop);
      container.removeEventListener("keydown", stop);
      if (restoringRef.current.get(container) === stop) {
        restoringRef.current.delete(container);
      }
    };

    const tick = () => {
      const now = performance.now();
      if (Math.abs(container.scrollTop - top) >= 1) {
        container.scrollTop = top;
      }

      if (Math.abs(container.scrollTop - top) < 1) {
        reachedAt ??= now;
        if (now - reachedAt >= RESTORE_SETTLE_MS) {
          stop();
          return;
        }
      } else {
        reachedAt = null;
        if (container.scrollHeight !== lastScrollHeight) {
          lastScrollHeight = container.scrollHeight;
          growthDeadline = now + RESTORE_TIMEOUT_MS;
        }
        if (now > growthDeadline) {
          stop();
          return;
        }
      }

      frame = window.requestAnimationFrame(tick);
    };

    restoringRef.current.set(container, stop);
    tick();

    // Never fight the user for the scroll position.
    container.addEventListener("wheel", stop, { passive: true, once: true });
    container.addEventListener("touchstart", stop, { passive: true, once: true });
    container.addEventListener("keydown", stop, { once: true });

    return stop;
  }, []);

  const restore = useCallback(() => {
    const entryKey = getHistoryEntryKey();
    if (!entryKey) {
      return;
    }

    const cleanups: (() => void)[] = [];
    const handled = new WeakSet<Element>();

    const restoreIfSaved = (container: Element) => {
      if (handled.has(container)) {
        return;
      }
      handled.add(container);

      const id = container.getAttribute(SCROLL_ID_ATTRIBUTE);
      const top = id ? useScrollPositionStore.getState().entries[entryKey]?.[id] : undefined;
      if (id && top) {
        cleanups.push(restoreContainer(container, top));
      }
    };

    for (const container of document.querySelectorAll(CONTAINER_SELECTOR)) {
      restoreIfSaved(container);
    }

    // Containers can mount after the traversal, e.g. when a `loading.tsx` skeleton is replaced.
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) {
            continue;
          }
          if (node.matches(CONTAINER_SELECTOR)) {
            restoreIfSaved(node);
          }
          for (const container of node.querySelectorAll(CONTAINER_SELECTOR)) {
            restoreIfSaved(container);
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  }, [restoreContainer]);

  useLayoutEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    return restore();
  }, [pathname, search, restore]);

  // Traversal between two entries for the same URL leaves the deps above equal.
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    const onPopState = () => {
      cleanup?.();
      cleanup = restore();
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      cleanup?.();
    };
  }, [restore]);
};
