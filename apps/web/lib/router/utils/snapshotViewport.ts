import type { SnapshotDbSchema } from "@ovr/db/repository/snapshots";

type SnapshotViewport = {
  browser: string | null;
  viewportWidth: number | null;
  viewportHeight: number | null;
  viewportName: string | null;
};

export const getSnapshotViewport = (
  snapshot: Pick<SnapshotDbSchema, "browser" | "viewportWidth" | "viewportHeight" | "viewportName">,
): SnapshotViewport => ({
  browser: snapshot.browser || null,
  viewportWidth: snapshot.viewportWidth || null,
  viewportHeight: snapshot.viewportHeight || null,
  viewportName: snapshot.viewportName || null,
});
