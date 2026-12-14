export type SnapshotSize = {
  width: number;
  height: number;
};

export type SnapshotPaneData = {
  imagePath: string | null;
  alt: string;
  deviceScaleFactor: number;
  /** The image's size in pixels, or null if it isn't known. */
  imageSize: SnapshotSize | null;
};

export type CanvasImage = Pick<SnapshotPaneData, "imageSize" | "deviceScaleFactor">;

export type BaselineSnapshotPaneData = SnapshotPaneData & {
  commitSha: string | null;
  commitUrl: string | null;
};

/**
 * Diff overlays, one for each image: what was removed or changed tinted red on
 * the baseline, what was added or changed tinted green on the new snapshot.
 */
export type DiffImages = {
  baseline: string | null;
  newSnapshot: string | null;
};
