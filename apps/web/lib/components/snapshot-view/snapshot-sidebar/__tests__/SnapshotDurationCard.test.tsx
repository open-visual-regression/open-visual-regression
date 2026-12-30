import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";

import {
  type SnapshotDurationHistoryEntrySchema,
  type SnapshotHistoryAlign,
} from "@ovr/api/contracts/snapshots";
import { mocks } from "@ovr/mocks";

import { orpc } from "@/lib/orpc/client";
import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";
import { mockHandlers } from "@/lib/testing/mockHandlers";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { SnapshotDurationCard } from "../SnapshotDurationCard";

vi.mock("next/navigation");

const PROJECT_ID = "018f0000-0000-7000-8000-000000000001";
const SNAPSHOT_ID = "018f0000-0000-7000-8000-000000000002";

const ENTRIES: SnapshotDurationHistoryEntrySchema[] = [
  mocks.build.generateSnapshotDurationHistoryEntry({
    id: SNAPSHOT_ID,
    captureDurationMs: 2100,
    medianCaptureDurationMs: 700,
  }),
  mocks.build.generateSnapshotDurationHistoryEntry({
    captureDurationMs: 1400,
    medianCaptureDurationMs: 800,
  }),
];

const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });

type RenderCardOptions = {
  entries?: SnapshotDurationHistoryEntrySchema[];
  captureDurationMs?: number | null;
  align?: SnapshotHistoryAlign;
  sidebarOpen?: boolean;
};

const renderCard = ({
  entries,
  captureDurationMs = 2100,
  align = "end",
  sidebarOpen = true,
}: RenderCardOptions = {}) => {
  const queryClient = createQueryClient();
  queryClient.setQueryData(
    orpc.snapshots.getDurationHistory.queryKey({ input: { snapshotId: SNAPSHOT_ID, align } }),
    entries ? { snapshots: entries } : undefined,
  );

  render(
    <SnapshotDurationCard
      projectId={PROJECT_ID}
      snapshotId={SNAPSHOT_ID}
      viewportName="tablet"
      captureDurationMs={captureDurationMs}
      align={align}
    />,
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          <SnapshotPreferencesProvider
            initialPreferences={{ sidebarOpen, sidebarTab: "insights", showDiff: true }}
          >
            {children}
          </SnapshotPreferencesProvider>
        </QueryClientProvider>
      ),
    },
  );

  return queryClient;
};

describe("SnapshotDurationCard", () => {
  it("should show the snapshot's duration next to the median for the viewport", () => {
    renderCard({ entries: ENTRIES });

    expect(screen.getByRole("listitem", { name: "2.1s snapshot" })).toBeVisible();
    expect(screen.getByRole("listitem", { name: "700ms tablet" })).toBeVisible();
  });

  it("should show the snapshot's duration when its build is too old for the chart", () => {
    renderCard({ entries: ENTRIES.slice(1) });

    expect(screen.getByRole("listitem", { name: "2.1s snapshot" })).toBeVisible();
    expect(screen.getByRole("listitem", { name: "tablet" })).toBeVisible();
  });

  it("should show only the snapshot's duration when the median is unknown", () => {
    renderCard({
      entries: ENTRIES.map((entry) => ({ ...entry, medianCaptureDurationMs: null })),
    });

    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("listitem", { name: "2.1s snapshot" })).toBeVisible();
  });

  it("should say when the build being viewed has no duration", () => {
    renderCard({ entries: ENTRIES.slice(1), captureDurationMs: null, align: "center" });

    expect(screen.getByText("no duration in this build")).toBeVisible();
    expect(screen.queryByText("1.4s")).not.toBeInTheDocument();
  });

  it("should say when there are no durations", () => {
    renderCard({ entries: [] });

    expect(screen.getByText("no durations yet")).toBeVisible();
  });

  it("should say when the durations fail to load", async () => {
    mockHandlers.mockGetDurationHistory({
      error: { defined: false, code: "NOT_FOUND", status: 404, message: "Not found", data: null },
    });

    renderCard();

    expect(await screen.findByText("failed to load durations")).toBeVisible();
  });

  it("should load the durations when the sidebar is open", async () => {
    const getDurationHistory = mockHandlers.mockGetDurationHistory({ pending: true });

    renderCard();

    await waitFor(() =>
      expect(getDurationHistory).toHaveBeenCalledWith({ snapshotId: SNAPSHOT_ID, align: "end" }),
    );
  });

  it("should wait for the sidebar to open before loading the durations", () => {
    mockHandlers.mockGetDurationHistory({ pending: true });

    const queryClient = renderCard({ sidebarOpen: false });

    expect(queryClient.isFetching()).toBe(0);
  });
});
