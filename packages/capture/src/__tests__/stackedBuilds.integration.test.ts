import { Queue } from "bullmq";

import { dbClient } from "@ovr/db/client";
import { QueueName, queueOptions, type RedisConnection } from "@ovr/queue";

import { enqueueSnapshotDiff } from "../snapshots";
import { resolveStackedBuilds } from "../stackedBuilds";
import { describe, expect, test } from "./fixtures";

const isQueued = async (
  connection: RedisConnection,
  queueName: QueueName,
  jobId: string,
): Promise<boolean> => {
  const queue = new Queue(queueName, queueOptions(connection));
  try {
    return (await queue.getJob(jobId)) !== undefined;
  } finally {
    await queue.close();
  }
};

describe("resolveStackedBuilds", () => {
  test("queues a build's diffs once the parent build has its snapshots taken", async ({
    stackedBuilds: { parent, build },
    captureConfiguration,
    connection,
    metrics,
  }) => {
    const [parentSnapshot] = await dbClient.snapshots.createMany({
      values: [{ buildId: parent.id, ...captureConfiguration, targetId: "a", status: "queued" }],
    });
    const [snapshot] = await dbClient.snapshots.createMany({
      values: [{ buildId: build.id, ...captureConfiguration, targetId: "a", status: "success" }],
    });

    await enqueueSnapshotDiff(snapshot!.id);
    await resolveStackedBuilds();

    const diff = await dbClient.diffs.findBySnapshot(snapshot!.id);
    expect(await isQueued(connection, QueueName.SNAPSHOT_DIFF, diff!.id)).toBe(false);

    await dbClient.snapshots.updateStatus(parentSnapshot!.id, "success");
    await resolveStackedBuilds();

    expect(await isQueued(connection, QueueName.SNAPSHOT_DIFF, diff!.id)).toBe(true);
    expect(await dbClient.stackedBuilds.findByBuild(build.id)).toMatchObject({
      status: "resolved",
      parentBuildId: parent.id,
    });
    expect(await metrics.scrape()).toContain(
      'ovr_stacked_build_wait_seconds_count{outcome="compared"} 1',
    );
  });

  test("stores what the parent build shows for each target", async ({
    stackedBuilds: { parent, build },
    mainBuild,
    captureConfiguration,
  }) => {
    const [mainSnapshot] = await dbClient.snapshots.createMany({
      values: [
        { buildId: mainBuild.id, ...captureConfiguration, targetId: "skipped", status: "success" },
      ],
    });
    const [taken] = await dbClient.snapshots.createMany({
      values: [
        { buildId: parent.id, ...captureConfiguration, targetId: "taken", status: "success" },
        {
          buildId: parent.id,
          ...captureConfiguration,
          targetId: "skipped",
          status: "skipped",
          baselineSnapshotId: mainSnapshot!.id,
        },
        { buildId: parent.id, ...captureConfiguration, targetId: "failed", status: "error" },
      ],
    });
    await dbClient.snapshots.createMany({
      values: ["taken", "skipped", "failed", "added"].map((targetId) => ({
        buildId: build.id,
        ...captureConfiguration,
        targetId,
        status: "queued" as const,
      })),
    });

    await resolveStackedBuilds();

    const snapshots = await dbClient.snapshots.findByBuild(build.id);
    expect(
      Object.fromEntries(
        snapshots.map(({ targetId, baselineSnapshotId }) => [targetId, baselineSnapshotId]),
      ),
    ).toEqual({ taken: taken!.id, skipped: mainSnapshot!.id, failed: null, added: null });
  });

  test("queues the diffs again when it was interrupted while queueing them", async ({
    stackedBuilds: { build },
    captureConfiguration,
    connection,
  }) => {
    const [snapshot] = await dbClient.snapshots.createMany({
      values: [{ buildId: build.id, ...captureConfiguration, targetId: "a", status: "success" }],
    });
    const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });
    await dbClient.stackedBuilds.markReleasing(build.id, { fallbackReason: "build_failed" });

    await resolveStackedBuilds();

    expect(await isQueued(connection, QueueName.SNAPSHOT_DIFF, diff!.id)).toBe(true);
    expect(await dbClient.stackedBuilds.findByBuild(build.id)).toMatchObject({
      status: "resolved",
      fallbackReason: "build_failed",
    });
  });

  test("finishes a build that has nothing to compare", async ({
    stackedBuilds: { parent, build },
    captureConfiguration,
    connection,
  }) => {
    await dbClient.builds.updateProcessingStatus(parent.id, "canceled");
    await dbClient.snapshots.createMany({
      values: [{ buildId: build.id, ...captureConfiguration, targetId: "a", status: "skipped" }],
    });

    await resolveStackedBuilds();

    expect(await isQueued(connection, QueueName.BUILD_FINALIZE, build.id)).toBe(true);
  });
});
