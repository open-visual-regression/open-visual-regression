import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { type BuildSnapshotSchema } from "@ovr/api/contracts/snapshots";
import { mocks } from "@ovr/mocks";

import { orpc } from "@/lib/orpc/client";
import { flaggedSnapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";
import { describe, expect, it, render, screen } from "@/test-utils";

import { FlakySnapshotsSection } from "../FlakySnapshotsSection";

const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });

const renderSection = (snapshots: BuildSnapshotSchema[]) => {
  const queryClient = createQueryClient();
  queryClient.setQueryData(
    orpc.snapshots.list.infiniteKey(flaggedSnapshotsListInfiniteOptions("flaky")),
    {
      pages: [{ snapshots, total: snapshots.length, nextCursor: null }],
      pageParams: [undefined],
    },
  );

  return render(<FlakySnapshotsSection />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
};

describe("FlakySnapshotsSection", () => {
  it("should link each flaky snapshot to its review page with its project", () => {
    renderSection([
      mocks.build.generateBuildSnapshot({
        id: "snapshot-1",
        buildId: "build-1",
        project: { id: "project-1", name: "Storefront" },
        targetName: "home-page",
        isFlaky: true,
      }),
    ]);

    expect(screen.getByRole("region", { name: "flaky snapshots" })).toBeVisible();
    expect(screen.getByText("Storefront")).toBeVisible();
    expect(screen.getByRole("link", { name: /home-page/ })).toHaveAttribute(
      "href",
      "/projects/project-1/builds/build-1/snapshots/snapshot-1",
    );
  });

  it("should hide the carousel when no snapshots are flaky", () => {
    const { container } = renderSection([]);

    expect(container).toBeEmptyDOMElement();
  });
});
