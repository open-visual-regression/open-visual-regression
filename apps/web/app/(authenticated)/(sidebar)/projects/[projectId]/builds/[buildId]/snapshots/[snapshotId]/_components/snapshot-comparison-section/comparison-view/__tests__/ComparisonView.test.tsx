import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";
import { describe, expect, it, render, screen, within } from "@/test-utils";

import { SnapshotDiffSwitch } from "../../../snapshot-actions/SnapshotDiffSwitch";
import { SnapshotZoomProvider } from "../../../snapshot-zoom/snapshot-zoom";
import { ComparisonView, type ComparisonViewProps } from "../ComparisonView";

const props: ComparisonViewProps = {
  baseline: {
    imagePath: "baseline.png",
    imageSize: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    alt: "baseline snapshot",
    commitSha: null,
    commitUrl: null,
  },
  newSnapshot: {
    imagePath: "new.png",
    alt: "new snapshot",
    deviceScaleFactor: 1,
    imageSize: { width: 1280, height: 800 },
  },
  diffImages: { baseline: "diff-baseline.png", newSnapshot: "diff.png" },
};

const renderComparison = (overrides: Partial<typeof props> = {}, { showDiff = true } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SnapshotPreferencesProvider
        initialPreferences={{ sidebarOpen: false, sidebarTab: "reviews", showDiff }}
      >
        <SnapshotZoomProvider>
          <SnapshotDiffSwitch />
          <ComparisonView {...props} {...overrides} />
        </SnapshotZoomProvider>
      </SnapshotPreferencesProvider>
    </QueryClientProvider>,
  );

describe("ComparisonView", () => {
  it("should show both snapshots side by side", () => {
    renderComparison();

    expect(screen.getByRole("img", { name: "baseline snapshot" })).toBeVisible();
    expect(screen.getByRole("img", { name: "new snapshot" })).toBeVisible();
  });

  it("should hide both overlays when the diff is turned off", async ({ user }) => {
    renderComparison();

    await user.click(screen.getByRole("switch"));

    expect(screen.getByRole("img", { name: "diff overlay of baseline snapshot" })).toHaveClass(
      "invisible",
    );
    expect(screen.getByRole("img", { name: "diff overlay of new snapshot" })).toHaveClass(
      "invisible",
    );
  });

  it("should open the zoom dialog on the snapshot that was clicked", async ({ user }) => {
    renderComparison();

    await user.click(screen.getByRole("button", { name: "zoom baseline" }));

    expect(screen.getByRole("dialog", { name: "baseline" })).toBeVisible();
  });

  it("should keep the diff hidden when it was turned off", () => {
    renderComparison({}, { showDiff: false });

    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("should open the new snapshot with the diff shown or hidden to match the split view", async ({
    user,
  }) => {
    renderComparison();

    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "zoom new" }));

    const dialog = screen.getByRole("dialog", { name: "new" });
    expect(within(dialog).getByRole("switch")).not.toBeChecked();
  });

  it("should keep the page's diff toggle in sync with the zoom dialog", async ({ user }) => {
    renderComparison();

    await user.click(screen.getByRole("button", { name: "zoom new" }));
    await user.click(within(screen.getByRole("dialog", { name: "new" })).getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "close" }));

    expect(screen.getByRole("switch")).not.toBeChecked();
  });
});
