import { Queue } from "bullmq";

import { dbClient } from "@ovr/db/client";
import {
  type CaptureGroupJobPayload,
  QueueName,
  queueOptions,
  type RedisConnection,
} from "@ovr/queue";

import { enqueueSnapshotDiff } from "../snapshots";
import { resolveStackedBuilds } from "../stackedBuilds";
import { describe, expect, test } from "./fixtures";

const WAIT_MINUTES = 5;

const findCaptureJobs = async (
  connection: RedisConnection,
  buildId: string,
): Promise<CaptureGroupJobPayload[]> => {
  const queue = new Queue<CaptureGroupJobPayload>(
    QueueName.SNAPSHOT_CAPTURE,
    queueOptions(connection),
  );
  try {
    const jobs = await queue.getJobs(["waiting", "prioritized"]);
    return jobs.map((job) => job.data).filter((payload) => payload.buildId === buildId);
  } finally {
    await queue.close();
  }
};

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
    await resolveStackedBuilds(WAIT_MINUTES);

    const diff = await dbClient.diffs.findBySnapshot(snapshot!.id);
    expect(await isQueued(connection, QueueName.SNAPSHOT_DIFF, diff!.id)).toBe(false);

    await dbClient.snapshots.updateStatus(parentSnapshot!.id, "success");
    await resolveStackedBuilds(WAIT_MINUTES);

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

    await resolveStackedBuilds(WAIT_MINUTES);

    const snapshots = await dbClient.snapshots.findByBuild(build.id);
    expect(
      Object.fromEntries(
        snapshots.map(({ targetId, baselineSnapshotId }) => [targetId, baselineSnapshotId]),
      ),
    ).toEqual({ taken: taken!.id, skipped: mainSnapshot!.id, failed: null, added: null });
  });

  test("waits for the parent build to be uploaded, for a while after the build's own snapshots are taken", async ({
    project,
    user,
    captureConfiguration,
  }) => {
    const build = await dbClient.builds.create({
      projectId: project.id,
      branch: "b",
      commitSha: "b1",
      processingStatus: "processing",
      artifactPath: "builds/b/artifact",
      createdBy: user.id,
    });
    await dbClient.stackedBuilds.create({
      buildId: build!.id,
      baseBranch: "a",
      baseCommitShas: ["a1"],
    });
    const [snapshot] = await dbClient.snapshots.createMany({
      values: [
        {
          buildId: build!.id,
          ...captureConfiguration,
          targetId: "a",
          status: "processing",
          updatedAt: new Date(Date.now() - 6 * 60_000).toISOString(),
        },
      ],
    });

    await resolveStackedBuilds(WAIT_MINUTES);
    expect(await dbClient.stackedBuilds.findByBuild(build!.id)).toMatchObject({
      status: "waiting",
    });

    await dbClient.snapshots.updateStatus(snapshot!.id, "success");
    await resolveStackedBuilds(WAIT_MINUTES);
    expect(await dbClient.stackedBuilds.findByBuild(build!.id)).toMatchObject({
      status: "waiting",
    });

    await resolveStackedBuilds(0);
    expect(await dbClient.stackedBuilds.findByBuild(build!.id)).toMatchObject({
      status: "resolved",
      fallbackReason: "timed_out",
    });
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

    await resolveStackedBuilds(WAIT_MINUTES);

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

    await resolveStackedBuilds(WAIT_MINUTES);

    expect(await isQueued(connection, QueueName.BUILD_FINALIZE, build.id)).toBe(true);
  });

  test("only takes the unaffected snapshots that the parent build doesn't have", async ({
    stackedBuilds: { parent, build },
    captureConfiguration,
    connection,
    metrics,
  }) => {
    const [taken] = await dbClient.snapshots.createMany({
      values: [
        { buildId: parent.id, ...captureConfiguration, targetId: "taken", status: "success" },
        { buildId: parent.id, ...captureConfiguration, targetId: "failed", status: "error" },
      ],
    });
    const [unaffected, missing] = await dbClient.snapshots.createMany({
      values: [
        {
          buildId: build.id,
          ...captureConfiguration,
          targetId: "taken",
          status: "queued",
          queuedReason: "parent_build_pending",
        },
        {
          buildId: build.id,
          ...captureConfiguration,
          targetId: "failed",
          status: "queued",
          queuedReason: "parent_build_pending",
        },
      ],
    });

    await resolveStackedBuilds(WAIT_MINUTES);

    expect(await dbClient.snapshots.findById(unaffected!.id)).toMatchObject({
      status: "skipped",
      queuedReason: null,
      baselineSnapshotId: taken!.id,
    });
    expect(await dbClient.snapshots.findById(missing!.id)).toMatchObject({
      status: "queued",
      queuedReason: null,
    });
    expect(await findCaptureJobs(connection, build.id)).toMatchObject([
      { snapshotIds: [missing!.id] },
    ]);
    const body = await metrics.scrape();
    expect(body).toContain('ovr_snapshots_created_total{status="queued"} 1');
    expect(body).toContain('ovr_snapshots_created_total{status="skipped"} 1');
  });

  test("takes every unaffected snapshot when the build is compared with an earlier commit's build", async ({
    stackedBuilds: { parent },
    project,
    user,
    captureConfiguration,
    connection,
  }) => {
    const build = await dbClient.builds.create({
      projectId: project.id,
      branch: "b",
      commitSha: "b2",
      artifactPath: "builds/b/artifact",
      createdBy: user.id,
    });
    await dbClient.stackedBuilds.create({
      buildId: build!.id,
      baseBranch: "a",
      baseCommitShas: ["a2", "a1"],
    });
    await dbClient.commitFinalizations.finalize({
      organizationId: project.organizationId,
      commitSha: "a2",
    });
    await dbClient.snapshots.createMany({
      values: [{ buildId: parent.id, ...captureConfiguration, targetId: "a", status: "success" }],
    });
    const [snapshot] = await dbClient.snapshots.createMany({
      values: [
        {
          buildId: build!.id,
          ...captureConfiguration,
          targetId: "a",
          status: "queued",
          queuedReason: "parent_build_pending",
        },
      ],
    });

    await resolveStackedBuilds(WAIT_MINUTES);

    expect(await findCaptureJobs(connection, build!.id)).toMatchObject([
      { snapshotIds: [snapshot!.id] },
    ]);
  });
});
