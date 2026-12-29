import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";

import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";
import { mockHandlers } from "@/lib/testing/mockHandlers";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { SnapshotSidebarToggle } from "../../snapshot-actions/SnapshotSidebarToggle";
import { SnapshotZoomButton } from "../../snapshot-actions/SnapshotZoomButton";
import { SnapshotZoomDialog } from "../../snapshot-zoom/SnapshotZoomDialog";
import { SnapshotLayout } from "../SnapshotLayout";

vi.mock("@/lib/router");
vi.mock("next/navigation");

const snapshotId = "019edfc7-e040-7492-86b2-ccfdc00cf6e2";

const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });

const renderComponent = (
  queryClient = createQueryClient(),
  sidebarOpen = false,
  children: React.ReactNode = <div>snapshot contents</div>,
) =>
  render(
    <SnapshotLayout
      actions={
        <>
          <SnapshotZoomButton />
          <SnapshotSidebarToggle snapshotId={snapshotId} />
        </>
      }
      sidebar={<div>sidebar contents</div>}
    >
      {children}
    </SnapshotLayout>,
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          <SnapshotPreferencesProvider
            initialPreferences={{ sidebarOpen, sidebarTab: "reviews", showDiff: true }}
          >
            {children}
          </SnapshotPreferencesProvider>
        </QueryClientProvider>
      ),
    },
  );

describe("SnapshotLayout", () => {
  it("should hide the sidebar until the toggle is clicked", () => {
    renderComponent();

    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("should show the sidebar when it was left open", () => {
    renderComponent(createQueryClient(), true);

    expect(screen.getByRole("complementary")).toHaveTextContent("sidebar contents");
    expect(screen.getByRole("button", { name: /collapse sidebar/i })).toBeVisible();
  });

  it("should open the sidebar when the expand toggle is clicked", async ({ user }) => {
    renderComponent();

    await user.click(screen.getByRole("button", { name: /expand sidebar/i }));

    expect(screen.getByRole("complementary")).toHaveTextContent("sidebar contents");
  });

  it("should close the sidebar when the collapse toggle is clicked", async ({ user }) => {
    renderComponent();

    await user.click(screen.getByRole("button", { name: /expand sidebar/i }));
    await user.click(screen.getByRole("button", { name: /collapse sidebar/i }));

    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("should prefetch the snapshot history when the sidebar opens", async ({ user }) => {
    const getHistory = mockHandlers.mockGetHistory();
    renderComponent();

    await user.click(screen.getByRole("button", { name: /expand sidebar/i }));

    await waitFor(() =>
      expect(getHistory).toHaveBeenCalledWith(expect.objectContaining({ snapshotId })),
    );
  });

  it("should not prefetch the snapshot history when the sidebar closes", async ({ user }) => {
    const getHistory = mockHandlers.mockGetHistory();
    renderComponent(new QueryClient({ defaultOptions: { queries: { retry: false } } }));

    await user.click(screen.getByRole("button", { name: /expand sidebar/i }));
    await waitFor(() => expect(getHistory).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("button", { name: /collapse sidebar/i }));

    expect(getHistory).toHaveBeenCalledTimes(1);
  });

  it("should open the zoom view on the new snapshot from the zoom button", async ({ user }) => {
    renderComponent(
      createQueryClient(),
      false,
      <SnapshotZoomDialog
        baseline={null}
        newSnapshot={{
          imagePath: "new.png",
          alt: "new snapshot",
          deviceScaleFactor: 1,
          imageSize: { width: 1280, height: 800 },
        }}
        diffImages={{ baseline: null, newSnapshot: null }}
      >
        <div>snapshot contents</div>
      </SnapshotZoomDialog>,
    );

    await user.click(screen.getByRole("button", { name: "zoom" }));

    expect(screen.getByRole("dialog", { name: "new" })).toBeVisible();
  });
});
