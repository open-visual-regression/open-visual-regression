import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {
  type SnapshotHistoryAlign,
  type SnapshotStatusHistoryEntrySchema,
} from "@ovr/api/contracts/snapshots";
import { mocks } from "@ovr/mocks";

import { orpc } from "@/lib/orpc/client";
import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";
import { mockHandlers } from "@/lib/testing/mockHandlers";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { SnapshotRecentHistoryCard } from "../SnapshotRecentHistoryCard";

const PROJECT_ID = "018f0000-0000-7000-8000-000000000001";
const SNAPSHOT_ID = "018f0000-0000-7000-8000-000000000002";

const ENTRIES: SnapshotStatusHistoryEntrySchema[] = [
  mocks.build.generateSnapshotStatusHistoryEntry({
    id: SNAPSHOT_ID,
    buildId: "build-1",
    buildName: "Add checkout page",
    createdAt: "2026-06-20T12:00:00.000Z",
  }),
  mocks.build.generateSnapshotStatusHistoryEntry({
    id: "snapshot-2",
    buildId: "build-2",
    buildName: null,
    commitSha: "c0ffee1234567890",
    branch: "feature/header",
    isMainBranch: false,
    createdAt: "2026-06-22T12:00:00.000Z",
    status: "needs_review",
  }),
];

const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });

type RenderCardOptions = {
  entries?: SnapshotStatusHistoryEntrySchema[];
  align?: SnapshotHistoryAlign;
  sidebarOpen?: boolean;
};

const renderCard = ({ entries, align = "end", sidebarOpen = true }: RenderCardOptions = {}) => {
  const queryClient = createQueryClient();
  queryClient.setQueryData(
    orpc.snapshots.getStatusHistory.queryKey({ input: { snapshotId: SNAPSHOT_ID, align } }),
    entries ? { snapshots: entries } : undefined,
  );

  render(
    <SnapshotRecentHistoryCard projectId={PROJECT_ID} snapshotId={SNAPSHOT_ID} align={align} />,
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

describe("SnapshotRecentHistoryCard", () => {
  it("should link each bar to the snapshot in its build", () => {
    renderCard({ entries: ENTRIES });

    expect(
      screen.getByRole("link", { name: "Add checkout page, unchanged, Jun 20 · main" }),
    ).toHaveAttribute("href", `/projects/${PROJECT_ID}/builds/build-1/snapshots/${SNAPSHOT_ID}`);
    expect(
      screen.getByRole("link", { name: "c0ffee1, needs review, Jun 22 · feature/header" }),
    ).toHaveAttribute("href", `/projects/${PROJECT_ID}/builds/build-2/snapshots/snapshot-2`);
  });

  it("should count the builds with each status and the ones on the main branch", () => {
    renderCard({ entries: ENTRIES });

    expect(screen.getByRole("listitem", { name: "1 unchanged" })).toBeVisible();
    expect(screen.getByRole("listitem", { name: "1 needs review" })).toBeVisible();
    expect(screen.getByText("1 main")).toBeVisible();
  });

  it("should mark the bar of the build being viewed", () => {
    renderCard({ entries: ENTRIES, align: "center" });

    expect(screen.getByRole("link", { current: true })).toHaveAccessibleName(/^Add checkout page/);
  });

  it("should move between builds with the keyboard, starting at the build being viewed", async ({
    user,
  }) => {
    renderCard({ entries: ENTRIES, align: "center" });

    await user.tab();
    expect(screen.getByRole("link", { name: /^Add checkout page/ })).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("link", { name: /^c0ffee1/ })).toHaveFocus();
  });

  it("should offer a link to the build when a bar is tapped", async ({ user }) => {
    renderCard({ entries: ENTRIES });

    await user.pointer({
      keys: "[TouchA]",
      target: screen.getByRole("link", { name: /^c0ffee1/ }),
    });

    expect(await screen.findByRole("link", { name: "view build" })).toHaveAttribute(
      "href",
      `/projects/${PROJECT_ID}/builds/build-2/snapshots/snapshot-2`,
    );
  });

  it("should show times when the builds ran in the last day", () => {
    renderCard({
      entries: Array.from({ length: 25 }, () =>
        mocks.build.generateSnapshotStatusHistoryEntry({ createdAt: new Date().toISOString() }),
      ),
    });

    expect(screen.getAllByText(/^\d+:\d{2} [AP]M$/)).toHaveLength(2);
  });

  it("should show only the newest date when there are few builds", () => {
    renderCard({ entries: ENTRIES });

    expect(screen.getByText("Jun 22")).toBeVisible();
    expect(screen.queryByText("Jun 20")).not.toBeInTheDocument();
  });

  it("should say when no build has finished", () => {
    renderCard({ entries: [] });

    expect(screen.getByText("no finished builds yet")).toBeVisible();
  });

  it("should say when the history fails to load", async () => {
    mockHandlers.mockGetStatusHistory({
      error: { defined: false, code: "NOT_FOUND", status: 404, message: "Not found", data: null },
    });

    renderCard();

    expect(await screen.findByText("failed to load recent history")).toBeVisible();
  });

  it("should load the history when the sidebar is open", async () => {
    const getStatusHistory = mockHandlers.mockGetStatusHistory({ pending: true });

    renderCard();

    await waitFor(() =>
      expect(getStatusHistory).toHaveBeenCalledWith({ snapshotId: SNAPSHOT_ID, align: "end" }),
    );
  });

  it("should wait for the sidebar to open before loading the history", () => {
    mockHandlers.mockGetStatusHistory({ pending: true });

    const queryClient = renderCard({ sidebarOpen: false });

    expect(queryClient.isFetching()).toBe(0);
  });
});
