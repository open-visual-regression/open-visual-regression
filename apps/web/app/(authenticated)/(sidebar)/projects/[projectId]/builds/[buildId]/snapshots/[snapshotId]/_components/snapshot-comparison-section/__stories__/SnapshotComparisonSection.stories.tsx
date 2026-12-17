import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { SnapshotPreferencesProvider } from "@/lib/providers/SnapshotPreferencesProvider";

import { diffImagesOf, hasDiffImages } from "../../snapshot-pane/diffImages";
import { ComparisonModeProvider } from "../comparison-view/comparison-mode";
import { ComparisonControls } from "../comparison-view/ComparisonControls";
import { SnapshotComparisonSection } from "../SnapshotComparisonSection";

const meta: Meta<typeof SnapshotComparisonSection> = {
  title: "Web/SnapshotComparisonSection",
  component: SnapshotComparisonSection,
  tags: ["autodocs"],
  parameters: {
    ovr: {
      viewports: ["desktop", "tablet", "mobile"],
    },
  },
  render: (args) => (
    <SnapshotPreferencesProvider
      initialPreferences={{ sidebarOpen: false, sidebarTab: "reviews", showDiff: true }}
    >
      <ComparisonModeProvider>
        <div className="flex flex-col">
          {args.baseline ? (
            <ComparisonControls hasDiff={hasDiffImages(diffImagesOf(args.diff))} />
          ) : null}
          <SnapshotComparisonSection {...args} />
        </div>
      </ComparisonModeProvider>
    </SnapshotPreferencesProvider>
  ),
};

export default meta;
type Story = StoryObj<typeof SnapshotComparisonSection>;

const newSnapshot = {
  id: "01970000-0000-7000-8000-000000000001",
  browser: "chromium",
  viewportWidth: 1280,
  viewportHeight: 720,
  viewportName: "desktop",
  deviceScaleFactor: 1,
  targetId: "button--primary",
  targetName: "Primary",
  targetTitle: "Button",
  imagePath: "new-desktop.png",
  imageWidth: 1280,
  imageHeight: 973,
  status: "unchanged" as const,
  errorMessage: null,
  hasUncaughtPageError: false,
  isFlaky: false,
  isNew: false,
  flags: [],
  isRebuildable: false,
  isReviewable: true,
  errorLogs: [],
  queuedMs: null,
  processingMs: null,
};

const mobileSnapshot = {
  ...newSnapshot,
  viewportWidth: 375,
  viewportHeight: 812,
  viewportName: "mobile",
  deviceScaleFactor: 1,
  imagePath: "new-mobile.png",
  imageWidth: 375,
  imageHeight: 1400,
};

const desktopBaseline = {
  imagePath: "baseline-desktop.png",
  imageWidth: 1280,
  imageHeight: 995,
  deviceScaleFactor: 1,
  commitSha: "abc1234567890",
  commitUrl: "https://github.com/acme/web/commit/abc1234567890",
};

const mobileBaseline = {
  ...desktopBaseline,
  imagePath: "baseline-mobile.png",
  imageWidth: 375,
  imageHeight: 1400,
};

export const NewOnly: Story = {
  args: {
    snapshot: newSnapshot,
    diff: null,
    baseline: null,
  },
};

export const SkippedWithBaseline: Story = {
  args: {
    snapshot: {
      ...newSnapshot,
      status: "skipped",
      imagePath: null,
      imageWidth: null,
      imageHeight: null,
    },
    diff: null,
    baseline: desktopBaseline,
  },
};

export const NewWithBaseline: Story = {
  args: {
    snapshot: newSnapshot,
    diff: {
      id: "01970000-0000-7000-8000-000000000002",
      processingStatus: "success",
      reviewStatus: "not_required",
      diffImagePath: null,
      baselineDiffImagePath: null,
      pixelDiffCount: 0,
      diffPercent: 0,
      baselineSnapshot: desktopBaseline,
    },
    baseline: desktopBaseline,
  },
};

export const NewWithBaselineAndDiff: Story = {
  args: {
    snapshot: newSnapshot,
    diff: {
      id: "01970000-0000-7000-8000-000000000003",
      processingStatus: "success",
      reviewStatus: "needs_review",
      diffImagePath: "diff-desktop-new.png",
      baselineDiffImagePath: "diff-desktop-baseline.png",
      pixelDiffCount: 120,
      diffPercent: 0.4,
      baselineSnapshot: desktopBaseline,
    },
    baseline: desktopBaseline,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The overlay shows once its size has loaded.
    const diffImage = await canvas.findByRole("img", {
      name: "diff overlay of snapshot of Button Primary",
    });

    await userEvent.click(canvas.getByRole("switch"));
    await expect(diffImage).toHaveClass("invisible");

    await userEvent.click(canvas.getByRole("switch"));
    await waitFor(() => expect(diffImage).not.toHaveClass("invisible"));
  },
};

export const SliderView: Story = {
  args: {
    snapshot: newSnapshot,
    diff: {
      id: "01970000-0000-7000-8000-000000000004",
      processingStatus: "success",
      reviewStatus: "needs_review",
      diffImagePath: "diff-desktop-new.png",
      baselineDiffImagePath: "diff-desktop-baseline.png",
      pixelDiffCount: 120,
      diffPercent: 0.4,
      baselineSnapshot: desktopBaseline,
    },
    baseline: desktopBaseline,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Switching to slider view keeps the diff toggle and shows a draggable handle.
    await userEvent.click(canvas.getByRole("tab", { name: "slider" }));

    const handle = canvas.getByRole("slider");
    await expect(handle).toBeVisible();
    await expect(canvas.getByRole("switch")).toBeChecked();

    // The handle is keyboard operable.
    const startPosition = Number(handle.getAttribute("aria-valuenow"));
    handle.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(Number(handle.getAttribute("aria-valuenow"))).toBeLessThan(startPosition);

    // Switching back restores the split view.
    await userEvent.click(canvas.getByRole("tab", { name: "split" }));
    await expect(canvas.queryByRole("slider")).not.toBeInTheDocument();
  },
};

export const MobileWithBaselineAndDiff: Story = {
  args: {
    snapshot: mobileSnapshot,
    diff: {
      id: "01970000-0000-7000-8000-000000000005",
      processingStatus: "success",
      reviewStatus: "needs_review",
      diffImagePath: "diff-mobile-new.png",
      baselineDiffImagePath: "diff-mobile-baseline.png",
      pixelDiffCount: 60_272,
      diffPercent: 11.5,
      baselineSnapshot: mobileBaseline,
    },
    baseline: mobileBaseline,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const images = [
      await canvas.findByRole("img", { name: "baseline snapshot of Button Primary" }),
      await canvas.findByRole("img", { name: "snapshot of Button Primary" }),
    ];

    for (const image of images) {
      const pane = image.parentElement!.parentElement!;
      await waitFor(() =>
        expect(image.getBoundingClientRect().width).toBeCloseTo(Math.min(pane.clientWidth, 375), 0),
      );
    }
  },
};

export const DifferentSizes: Story = {
  parameters: { ovr: { viewports: ["desktop"] } },
  args: {
    snapshot: newSnapshot,
    diff: {
      id: "01970000-0000-7000-8000-000000000006",
      processingStatus: "success",
      reviewStatus: "needs_review",
      diffImagePath: null,
      baselineDiffImagePath: null,
      pixelDiffCount: 0,
      diffPercent: 0,
      baselineSnapshot: mobileBaseline,
    },
    baseline: mobileBaseline,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const widthRatio = (baselineImage: HTMLElement, newImage: HTMLElement) =>
      baselineImage.getBoundingClientRect().width / newImage.getBoundingClientRect().width;

    const splitBaselineImage = await canvas.findByRole("img", {
      name: "baseline snapshot of Button Primary",
    });
    const splitNewImage = await canvas.findByRole("img", { name: "snapshot of Button Primary" });
    await waitFor(() =>
      expect(widthRatio(splitBaselineImage, splitNewImage)).toBeCloseTo(375 / 1280, 2),
    );

    await userEvent.click(canvas.getByRole("tab", { name: "slider" }));

    const sliderBaselineImage = await canvas.findByRole("img", {
      name: "baseline snapshot of Button Primary",
    });
    const sliderNewImage = await canvas.findByRole("img", { name: "snapshot of Button Primary" });
    await waitFor(() =>
      expect(widthRatio(sliderBaselineImage, sliderNewImage)).toBeCloseTo(375 / 1280, 2),
    );
    await expect(sliderBaselineImage.getBoundingClientRect().left).toBe(
      sliderNewImage.getBoundingClientRect().left,
    );
    await expect(sliderBaselineImage.getBoundingClientRect().top).toBe(
      sliderNewImage.getBoundingClientRect().top,
    );
  },
};
