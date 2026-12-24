import { setTimeout } from "node:timers/promises";

import { dbClient } from "../client";
import { describe, expect, test } from "./fixtures";

describe("buildSnapshotCounts", () => {
  describe("refresh", () => {
    test("should count reviewed snapshots as needing review", async ({
      build,
      captureConfiguration,
    }) => {
      const [approved, rejected] = await dbClient.snapshots.createMany({
        values: ["a", "b"].map((targetId) => ({
          buildId: build.id,
          ...captureConfiguration,
          targetId,
          status: "success" as const,
        })),
      });
      await dbClient.diffs.createMany({
        values: [
          { snapshotId: approved!.id, processingStatus: "success", reviewStatus: "approved" },
          { snapshotId: rejected!.id, processingStatus: "success", reviewStatus: "rejected" },
        ],
      });

      await dbClient.buildSnapshotCounts.refresh(build.id);

      expect(await dbClient.buildSnapshotCounts.findByBuild(build.id)).toEqual([
        { status: "needs_review", count: 2 },
      ]);
    });

    test("should include a diff that errors while the counts are being refreshed", async ({
      build,
      captureConfiguration,
    }) => {
      const snapshots = await dbClient.snapshots.createMany({
        values: ["a", "b"].map((targetId) => ({
          buildId: build.id,
          ...captureConfiguration,
          targetId,
          status: "success" as const,
        })),
      });
      const [diff] = await dbClient.diffs.createMany({
        values: snapshots.map((snapshot) => ({
          snapshotId: snapshot.id,
          processingStatus: "success" as const,
          reviewStatus: "needs_review" as const,
        })),
      });

      const { overlapping } = await dbClient.transaction(async (tx) => {
        await dbClient.diffs.removeBySnapshot(diff!.snapshotId, tx);
        await dbClient.diffs.createMany({
          values: [{ ...diff!, processingStatus: "error" }],
          tx,
        });
        await dbClient.buildSnapshotCounts.refresh(build.id, tx);
        const refreshing = dbClient.buildSnapshotCounts.refresh(build.id);
        await setTimeout(200);
        return { overlapping: refreshing };
      });
      await overlapping;

      expect(await dbClient.buildSnapshotCounts.findByBuild(build.id)).toEqual([
        { status: "needs_review", count: 1 },
        { status: "error", count: 1 },
      ]);
    });
  });
});
