import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { auth } from "@/lib/auth/auth";
import { orpcServerClient } from "@/lib/orpc/server";
import { describe, expect, it, render, screen, within } from "@/test-utils";

import OverviewPage from "../page";

vi.mock("next/headers");
vi.mock("next/server");

vi.mock("@/lib/auth/auth");
vi.mock("@/lib/orpc/server");

const mockGetSession = vi.mocked(auth.api.getSession);
const listFlakySnapshots = vi.mocked(orpcServerClient.snapshots.listFlaky);
const listSnapshots = vi.mocked(orpcServerClient.snapshots.list);

const getBuildThroughput = vi.mocked(orpcServerClient.builds.getThroughput);
const getSnapshotThroughput = vi.mocked(orpcServerClient.snapshots.getThroughput);
const getCaptureDurations = vi.mocked(orpcServerClient.snapshots.getCaptureDurations);
const listSlowestSnapshots = vi.mocked(orpcServerClient.snapshots.listSlowest);

const renderPage = async () =>
  render(await OverviewPage(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    ),
  });

describe("OverviewPage", () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser(),
      session: mocks.session.generateSession(),
    });
    getBuildThroughput.mockResolvedValue({ buckets: [] });
    getSnapshotThroughput.mockResolvedValue({ buckets: [] });
    getCaptureDurations.mockResolvedValue({ overall: null, days: [] });
    listSlowestSnapshots.mockResolvedValue({ snapshots: [] });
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

  it("should link to the projects, builds, and snapshots pages from the menu", async ({ user }) => {
    await renderPage();

    await user.click(screen.getByRole("button", { name: "more overview links" }));

    expect(await screen.findByRole("menuitem", { name: "projects" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(screen.getByRole("menuitem", { name: "builds" })).toHaveAttribute("href", "/builds");
    expect(screen.getByRole("menuitem", { name: "snapshots" })).toHaveAttribute(
      "href",
      "/snapshots",
    );
  });

  it("should show recent builds and snapshots by status", async () => {
    getBuildThroughput.mockResolvedValue({
      buckets: [
        {
          startsAt: "2026-01-01T00:00:00.000Z",
          endsAt: "2026-01-01T06:00:00.000Z",
          counts: [
            { status: "unchanged", count: 4 },
            { status: "error", count: 1 },
          ],
        },
        {
          startsAt: "2026-01-01T06:00:00.000Z",
          endsAt: "2026-01-01T12:00:00.000Z",
          counts: [{ status: "unchanged", count: 7 }],
        },
      ],
    });
    getSnapshotThroughput.mockResolvedValue({
      buckets: [
        {
          startsAt: "2026-01-01T00:00:00.000Z",
          endsAt: "2026-01-01T06:00:00.000Z",
          counts: [
            { status: "unchanged", count: 3477 },
            { status: "auto_approved", count: 3 },
            { status: "needs_review", count: 2 },
          ],
        },
      ],
    });

    await renderPage();

    const builds = within(screen.getByRole("region", { name: "builds published" }));
    expect(builds.getByText("12")).toBeVisible();
    expect(builds.getByRole("listitem", { name: "11 unchanged" })).toBeVisible();
    expect(builds.getByRole("listitem", { name: "1 error" })).toBeVisible();
    const snapshots = within(screen.getByRole("region", { name: "snapshots processed" }));
    expect(snapshots.getByText("3,482")).toBeVisible();
    expect(snapshots.getByRole("listitem", { name: "3 auto approved" })).toBeVisible();
    expect(snapshots.getByRole("listitem", { name: "2 needs review" })).toBeVisible();
  });

  it("should show the snapshot duration percentiles", async () => {
    getCaptureDurations.mockResolvedValue({
      overall: { p50: 570, p90: 960, p99: 2900 },
      days: [
        { startsAt: "2026-01-05T00:00:00.000Z", percentiles: { p50: 570, p90: 960, p99: 2900 } },
      ],
    });

    await renderPage();

    const snapshotDuration = within(
      screen.getByRole("region", { name: "median snapshot duration" }),
    );
    expect(snapshotDuration.getByRole("listitem", { name: "570ms p50" })).toBeVisible();
    expect(snapshotDuration.getByRole("listitem", { name: "960ms p90" })).toBeVisible();
    expect(snapshotDuration.getByRole("listitem", { name: "2.9s p99" })).toBeVisible();
  });

  it("should link to the slowest snapshots", async () => {
    listSlowestSnapshots.mockResolvedValue({
      snapshots: [
        {
          id: "snapshot-1",
          buildId: "build-1",
          project: { id: "project-1", name: "Storefront" },
          targetTitle: "Reports",
          targetName: "Ten Thousand Rows",
          browser: "chromium",
          viewportWidth: 1280,
          viewportName: "desktop",
          captureDurationMs: 3431,
          recentCaptureDurationsMs: [3300, 3431],
        },
      ],
    });

    await renderPage();

    const slowest = within(screen.getByRole("region", { name: "slowest snapshots" }));
    expect(
      slowest.getByRole("link", {
        name: "snapshot of Reports Ten Thousand Rows, Storefront, chromium desktop, took 3.4s",
      }),
    ).toHaveAttribute("href", "/projects/project-1/builds/build-1/snapshots/snapshot-1");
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
