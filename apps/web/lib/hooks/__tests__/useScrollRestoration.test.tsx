import { beforeEach, vi } from "vitest";

import { useScrollPositionStore } from "@/lib/stores/scrollPositionStore";
import { describe, expect, it, renderHook } from "@/test-utils";

import { useScrollRestoration } from "../useScrollRestoration";

vi.mock("next/navigation", () => ({
  usePathname: () => "/builds",
  useSearchParams: () => new URLSearchParams(),
}));

const addContainer = (id: string, scrollTop: number) => {
  const container = document.createElement("ul");
  container.setAttribute("data-scroll-restoration-id", id);
  container.scrollTop = scrollTop;
  document.body.append(container);
};

const savedEntries = () => Object.values(useScrollPositionStore.getState().entries);

describe("useScrollRestoration", () => {
  beforeEach(() => {
    document.body.replaceChildren();
    useScrollPositionStore.setState({ entries: {} });
    // An entry the App Router has committed.
    window.history.replaceState({ __NA: true }, "");
  });

  it("should keep scrolling the user did before the app mounted", () => {
    addContainer("builds-list", 150);
    addContainer("sidebar", 0);

    renderHook(() => useScrollRestoration());

    expect(savedEntries()).toEqual([{ "builds-list": 150 }]);
  });

  it("should save nothing for an entry the App Router has not committed", () => {
    window.history.replaceState(null, "");
    addContainer("builds-list", 150);

    renderHook(() => useScrollRestoration());

    expect(savedEntries()).toEqual([]);
  });
});
