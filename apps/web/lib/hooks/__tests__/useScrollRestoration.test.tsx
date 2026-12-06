import { vi } from "vitest";

import { ScrollRestoration } from "@/lib/providers/ScrollRestoration";
import { describe, expect, it, render, screen } from "@/test-utils";

vi.mock("next/navigation");

describe("useScrollRestoration", () => {
  it("should return to where the user scrolled before hydration after going back", () => {
    window.history.replaceState({ __NA: true }, "");
    render(<ul aria-label="builds" data-scroll-restoration-id="builds-list" />);
    const list = screen.getByRole("list", { name: "builds" });
    list.scrollTop = 150;

    render(<ScrollRestoration />);
    list.scrollTop = 0;
    window.dispatchEvent(new PopStateEvent("popstate"));

    expect(list.scrollTop).toBe(150);
  });
});
