import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { orpc } from "@/lib/orpc/client";
import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";
import { mockHandlers } from "@/lib/testing/mockHandlers";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { SnapshotSidebarCodeContent } from "../SnapshotSidebarCodeContent";

const SNAPSHOT_ID = "018f0000-0000-7000-8000-000000000002";

const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });

const renderContent = (queryClient: QueryClient, sidebarOpen = true) =>
  render(<SnapshotSidebarCodeContent snapshot={{ id: SNAPSHOT_ID, fileUrl: null }} />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <SnapshotPreferencesProvider
          initialPreferences={{ sidebarOpen, sidebarTab: "code", showDiff: true }}
        >
          {children}
        </SnapshotPreferencesProvider>
      </QueryClientProvider>
    ),
  });

describe("SnapshotSidebarCodeContent", () => {
  it("should render the snapshot's code", () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(
      orpc.snapshots.getCode.queryKey({ input: { snapshotId: SNAPSHOT_ID } }),
      {
        code: {
          file: "src/Button.stories.tsx",
          line: 1,
          content: "export const Default = {};",
          tokens: null,
        },
      },
    );

    renderContent(queryClient);

    expect(screen.getByText("export const Default = {};")).toBeVisible();
  });

  it("should load the code when the sidebar is open", async () => {
    const getCode = mockHandlers.mockGetCode({ pending: true });

    renderContent(createQueryClient());

    await waitFor(() =>
      expect(getCode).toHaveBeenCalledWith(expect.objectContaining({ snapshotId: SNAPSHOT_ID })),
    );
  });

  it("should not request the code while the sidebar is closed", () => {
    mockHandlers.mockGetCode({ pending: true });
    const queryClient = createQueryClient();

    renderContent(queryClient, false);

    expect(queryClient.isFetching()).toBe(0);
  });
});
