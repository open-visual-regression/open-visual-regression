import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";
import { mocks } from "@ovr/mocks";

import { describe, expect, it, render, screen } from "@/test-utils";

import { BuildSnapshotHeader } from "../BuildSnapshotHeader";

const snapshot: SnapshotSchema = {
  id: "019edfc7-e040-7492-86b2-ccfdc00cf6e2",
  buildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e0",
  project: { id: "019edfc7-e040-7492-86b2-ccfdc00cf6e1", name: "Acme Web" },
  browser: "chromium",
  viewportWidth: 1280,
  viewportHeight: 800,
  viewportName: "desktop",
  deviceScaleFactor: 1,
  targetId: "ui-button--primary",
  targetName: "Kitchen Sink",
  targetTitle: "UI/Button",
  fileUrl: null,
  imagePath: "new.png",
  imageWidth: 1280,
  imageHeight: 800,
  status: "needs_review",
  errorMessage: null,
  hasUncaughtPageError: false,
  isFlaky: false,
  isNew: false,
  flags: [],
  isRebuildable: false,
  isReviewable: true,
  errorLogs: [],
  queuedMs: 12_000,
  processingMs: 4_100,
  captureDurationMs: 3_400,
};

describe("BuildSnapshotHeader", () => {
  it("should show the snapshot status badge", () => {
    const build = mocks.build.generateBuild();
    render(<BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={null} />);

    expect(screen.getByText("needs review")).toBeVisible();
  });

  it("should show a flaky badge when the story has been flagged", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader
        snapshot={{ ...snapshot, isFlaky: true }}
        build={build}
        storybookHref={null}
      />,
    );

    expect(screen.getByText("flaky")).toBeVisible();
  });

  it("should not show a flaky badge when the story has not been flagged", () => {
    const build = mocks.build.generateBuild();
    render(<BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={null} />);

    expect(screen.queryByText("flaky")).not.toBeInTheDocument();
  });

  it("should show a new badge when the snapshot had no baseline to compare against", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader
        snapshot={{ ...snapshot, isNew: true }}
        build={build}
        storybookHref={null}
      />,
    );

    expect(screen.getByText("new")).toBeVisible();
  });

  it("should not show a new badge when the snapshot was compared against a baseline", () => {
    const build = mocks.build.generateBuild();
    render(<BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={null} />);

    expect(screen.queryByText("new")).not.toBeInTheDocument();
  });

  it("should show the error alert when the snapshot failed to capture", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader
        snapshot={{ ...snapshot, status: "error" }}
        build={build}
        storybookHref={null}
      />,
    );

    expect(screen.getByText("Error")).toBeVisible();
    expect(screen.getByText("This snapshot failed to capture.")).toBeVisible();
  });

  it("should show the specific render error message when one was captured", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader
        snapshot={{
          ...snapshot,
          status: "error",
          errorMessage: "Cannot read properties of undefined (reading 'items')",
        }}
        build={build}
        storybookHref={null}
      />,
    );

    expect(screen.getByText("Error")).toBeVisible();
    expect(screen.getByText("Cannot read properties of undefined (reading 'items')")).toBeVisible();
  });

  it("should show a warning when an uncaught page error occurred but the snapshot still captured", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader
        snapshot={{ ...snapshot, status: "unchanged", hasUncaughtPageError: true }}
        build={build}
        storybookHref={null}
      />,
    );

    expect(screen.getByText("Warning")).toBeVisible();
  });

  it("should not show the error alert when the snapshot did not fail to capture", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader
        snapshot={{ ...snapshot, status: "unchanged" }}
        build={build}
        storybookHref={null}
      />,
    );

    expect(screen.queryByText("Error")).not.toBeInTheDocument();
  });

  it("should render the view story link when the story is hosted", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader
        snapshot={snapshot}
        build={build}
        storybookHref="/api/storybook/mock-build/index.html?path=/story/ui-button--primary"
      />,
    );

    expect(screen.getByRole("link", { name: /view story/i })).toBeVisible();
  });

  it("should not render the view story link when the story is not hosted", () => {
    const build = mocks.build.generateBuild();
    render(<BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={null} />);

    expect(screen.queryByRole("link", { name: /view story/i })).not.toBeInTheDocument();
  });

  it("should link to the snapshot's code when the project has a git integration", () => {
    const build = mocks.build.generateBuild();
    const fileUrl = "https://github.com/acme/web/blob/abc123/src/Button.stories.tsx";
    render(
      <BuildSnapshotHeader
        snapshot={{ ...snapshot, fileUrl }}
        build={build}
        storybookHref={null}
      />,
    );

    expect(screen.getByRole("link", { name: /view code/i })).toHaveAttribute("href", fileUrl);
  });

  it("should not render the view code link when there is no link to the code", () => {
    const build = mocks.build.generateBuild();
    render(<BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={null} />);

    expect(screen.queryByRole("link", { name: /view code/i })).not.toBeInTheDocument();
  });

  it("should name the snapshot's project when asked to", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={null} showProject />,
    );

    expect(screen.getByText("Acme Web")).toBeVisible();
  });

  it("should show how long the snapshot took", () => {
    const build = mocks.build.generateBuild();
    render(<BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={null} />);

    expect(screen.getByRole("img", { name: "duration" })).toBeVisible();
    expect(screen.getByText("3.4s")).toBeVisible();
  });

  it("should not show how long the snapshot was queued", () => {
    const build = mocks.build.generateBuild();
    render(<BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={null} />);

    expect(screen.queryByText(/queued \d/)).not.toBeInTheDocument();
  });

  it("should not show the duration while the snapshot is still processing", () => {
    const build = mocks.build.generateBuild();
    render(
      <BuildSnapshotHeader
        snapshot={{ ...snapshot, status: "processing", captureDurationMs: null }}
        build={build}
        storybookHref={null}
      />,
    );

    expect(screen.queryByRole("img", { name: "duration" })).not.toBeInTheDocument();
  });
});
