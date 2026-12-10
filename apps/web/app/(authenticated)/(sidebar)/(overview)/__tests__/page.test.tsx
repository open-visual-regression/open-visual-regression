import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { orpcServerClient } from "@/lib/orpc/server";
import { describe, expect, it, render, screen } from "@/test-utils";

import OverviewPage from "../page";

vi.mock("next/server");

vi.mock("@/lib/orpc/server");

const listFlakySnapshots = vi.mocked(orpcServerClient.snapshots.listFlaky);
const listSnapshots = vi.mocked(orpcServerClient.snapshots.list);

const renderPage = async () =>
  render(await OverviewPage(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    ),
  });

describe("OverviewPage", () => {
  beforeEach(() => {
    listFlakySnapshots.mockResolvedValue({ snapshots: [], total: 0, nextCursor: null });
    listSnapshots.mockResolvedValue({ snapshots: [], total: 0, nextCursor: null });
  });

  it.each([
    ["projects", "/projects"],
    ["builds", "/builds"],
    ["snapshots", "/snapshots"],
  ])("should link to the %s page", async (name, href) => {
    await renderPage();

    expect(screen.getByRole("heading", { name: "overview" })).toBeVisible();
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  });

  it("should show the flaky snapshots and the snapshots with warnings", async () => {
    listFlakySnapshots.mockResolvedValue({
      snapshots: [mocks.build.generateBuildSnapshot({ targetName: "home-page", isFlaky: true })],
      total: 1,
      nextCursor: null,
    });
    listSnapshots.mockResolvedValue({
      snapshots: [
        mocks.build.generateBuildSnapshot({
          targetName: "checkout-page",
          hasUncaughtPageError: true,
        }),
      ],
      total: 1,
      nextCursor: null,
    });

    await renderPage();

    expect(screen.getByRole("region", { name: "flaky snapshots" })).toContainElement(
      screen.getByRole("link", { name: /home-page/ }),
    );
    expect(screen.getByRole("region", { name: "snapshots with warnings" })).toContainElement(
      screen.getByRole("link", { name: /checkout-page/ }),
    );
  });
});
