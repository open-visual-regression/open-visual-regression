import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { Tabs, TabsList } from "@ovr/ui/components/tabs";

import { mockHandlers } from "@/lib/testing/mockHandlers";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { SnapshotInsightsTabTrigger } from "../SnapshotInsightsTabTrigger";

const SNAPSHOT_ID = "018f0000-0000-7000-8000-000000000002";

const renderComponent = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Tabs defaultValue="reviews">
        <TabsList>
          <SnapshotInsightsTabTrigger snapshotId={SNAPSHOT_ID} align="center" />
        </TabsList>
      </Tabs>
    </QueryClientProvider>,
  );

describe("SnapshotInsightsTabTrigger", () => {
  it("should prefetch the insights when the tab is hovered", async ({ user }) => {
    const getStatusHistory = mockHandlers.mockGetStatusHistory();
    const getDurationHistory = mockHandlers.mockGetDurationHistory();
    renderComponent();

    await user.hover(screen.getByRole("tab", { name: "Insights" }));

    await waitFor(() =>
      expect(getStatusHistory).toHaveBeenCalledWith({ snapshotId: SNAPSHOT_ID, align: "center" }),
    );
    await waitFor(() =>
      expect(getDurationHistory).toHaveBeenCalledWith({ snapshotId: SNAPSHOT_ID, align: "center" }),
    );
  });

  it("should prefetch the insights when the tab is focused", async ({ user }) => {
    const getStatusHistory = mockHandlers.mockGetStatusHistory();
    const getDurationHistory = mockHandlers.mockGetDurationHistory();
    renderComponent();

    await user.tab();

    expect(screen.getByRole("tab", { name: "Insights" })).toHaveFocus();
    await waitFor(() =>
      expect(getStatusHistory).toHaveBeenCalledWith({ snapshotId: SNAPSHOT_ID, align: "center" }),
    );
    await waitFor(() =>
      expect(getDurationHistory).toHaveBeenCalledWith({ snapshotId: SNAPSHOT_ID, align: "center" }),
    );
  });
});
