import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Queue, Worker } from "bullmq";
import * as tar from "tar";

import { dbClient } from "@ovr/db/client";
import {
  QueueName,
  queueOptions,
  type RedisConnection,
  type CaptureGroupJobPayload,
  type FinalizeJobPayload,
} from "@ovr/queue";
import { storage } from "@ovr/storage";

import { extractBuild } from "../extract";
import { describe, expect, test, writeStorybookBuildMarkers } from "./fixtures";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const IFRAME_TEMPLATE = await readFile(path.join(TEST_DIR, "html/iframe-template.html"), "utf-8");

const collectJobs = async <T>(
  connection: RedisConnection,
  queueName: QueueName,
  count: number,
): Promise<T[]> => {
  const worker = new Worker<T>(queueName, async (job) => job.data, { connection });

  try {
    return await new Promise<T[]>((resolve, reject) => {
      const jobs: T[] = [];

      worker.on("completed", (job) => {
        jobs.push(job.data);
        if (jobs.length === count) {
          resolve(jobs);
        }
      });

      worker.on("failed", (_job, error) => reject(error));
    });
  } finally {
    await worker.close();
  }
};

const collectCaptureGroupJobs = (
  connection: RedisConnection,
  count: number,
): Promise<CaptureGroupJobPayload[]> =>
  collectJobs<CaptureGroupJobPayload>(connection, QueueName.SNAPSHOT_CAPTURE, count);

const buildArtifactTarball = async (
  storyParameters: Record<
    string,
    {
      viewports?: string[];
      diff?: { threshold?: unknown; highlight?: unknown };
      diffThreshold?: number;
      waitForTimeout?: number;
      blockExternalRequests?: unknown;
      screenshotStability?: string;
      reducedMotion?: unknown;
      skip?: boolean;
      __throw?: boolean;
    }
  > = {},
): Promise<Buffer> => {
  const sourceDir = await mkdtemp(path.join(tmpdir(), "ovr-extract-fixture-"));

  try {
    await writeFile(
      path.join(sourceDir, "iframe.html"),
      IFRAME_TEMPLATE.replace('"__OVR_STORY_PARAMETERS_JSON__"', JSON.stringify(storyParameters)),
    );
    await writeFile(path.join(sourceDir, "runtime.js"), "console.log('hi')");
    await writeStorybookBuildMarkers(sourceDir);

    const tarballPath = path.join(sourceDir, "..", `${path.basename(sourceDir)}.tar.gz`);
    await tar.create({ gzip: true, file: tarballPath, cwd: sourceDir }, ["."]);

    const { readFile } = await import("node:fs/promises");
    const buffer = await readFile(tarballPath);
    await rm(tarballPath, { force: true });
    return buffer;
  } finally {
    await rm(sourceDir, { recursive: true, force: true });
  }
};

type BaselineBuild = { id: string; projectId: string; createdBy: string | null };

type CaptureViewport = { browser: string; viewportWidth: number; viewportHeight: number };

describe("extractBuild", () => {
  test("creates a snapshot per target x viewport and enqueues one capture-group job per browser", async ({
    mainBuild,
    captureConfiguration,
    connection,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    const targets = [
      { id: "story-a", title: "Story", name: "A" },
      { id: "story-b", title: "Story", name: "B" },
    ];

    await extractBuild(mainBuild.id, targets, [captureConfiguration], 0.05);

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshots).toHaveLength(2);
    expect(snapshots.map((snapshot) => snapshot.targetId).sort()).toEqual(["story-a", "story-b"]);
    expect(snapshots.every((snapshot) => snapshot.browser === captureConfiguration.browser)).toBe(
      true,
    );

    const [job] = await collectCaptureGroupJobs(connection, 1);
    expect(job).toEqual({
      buildId: mainBuild.id,
      browser: captureConfiguration.browser,
      externalRequestAllowlist: null,
      deviceScaleFactor: 1,
      snapshotIds: expect.arrayContaining(snapshots.map((snapshot) => snapshot.id)),
      deadline: expect.any(Number),
    });
    expect(job!.snapshotIds).toHaveLength(2);
  });

  test("cancels the snapshots it creates and skips enqueuing capture when the build was superseded mid-extract", async ({
    mainBuild,
    captureConfiguration,
    connection,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await dbClient.builds.cancelIfInProgress(mainBuild.id, null);

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.05,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.status).toBe("canceled");

    const captureQueue = new Queue(QueueName.SNAPSHOT_CAPTURE, queueOptions(connection));
    try {
      const waiting = await captureQueue.getJobs(["waiting", "delayed", "prioritized"]);
      expect(waiting).toHaveLength(0);
    } finally {
      await captureQueue.close();
    }
  });

  test("resolves a story's parameters.ovr.viewports override into one snapshot per named viewport", async ({
    mainBuild,
  }) => {
    const tarball = await buildArtifactTarball({ "story-a": { viewports: ["mobile"] } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    const viewports = [
      {
        name: "desktop",
        browser: "chromium",
        viewportWidth: 1280,
        viewportHeight: 0,
        default: true,
      },
      { name: "mobile", browser: "chromium", viewportWidth: 375, viewportHeight: 0 },
    ];

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      viewports,
      0.05,
    );

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]!.viewportWidth).toBe(375);
    expect(snapshots[0]!.viewportName).toBe("mobile");
  });

  test("falls back to a '{width}x{height}' viewport name when the config doesn't name it", async ({
    mainBuild,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [{ browser: "chromium", viewportWidth: 1280, viewportHeight: 0 }],
      0.05,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.viewportName).toBe("1280xauto");
  });

  test("records the file each target is in", async ({ mainBuild, captureConfiguration }) => {
    const tarball = await buildArtifactTarball({ "story-b": { skip: true } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [
        { id: "story-a", title: "Story", name: "A", file: "src/A.stories.tsx" },
        { id: "story-b", title: "Story", name: "B", file: "src/B.stories.tsx" },
        { id: "story-c", title: "Story", name: "C" },
      ],
      [captureConfiguration],
      0.05,
    );

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshots.map((snapshot) => snapshot.targetFile)).toEqual([
      "src/A.stories.tsx",
      "src/B.stories.tsx",
      null,
    ]);
  });

  test("marks a story's snapshot as errored when the story fails to load", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball({ "story-a": { __throw: true } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.05,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot).toMatchObject({ targetId: "story-a", status: "error" });

    const logs = await dbClient.snapshotLogs.findBySnapshot(snapshot!.id);
    expect(logs).toContainEqual(
      expect.objectContaining({
        level: "error",
        message: expect.stringContaining("failed to load"),
      }),
    );
  });

  test("captures the readable stories while excluding an unreadable one from the group", async ({
    mainBuild,
    captureConfiguration,
    connection,
  }) => {
    const tarball = await buildArtifactTarball({ "story-bad": { __throw: true } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [
        { id: "story-good", title: "Story", name: "Good" },
        { id: "story-bad", title: "Story", name: "Bad" },
      ],
      [captureConfiguration],
      0.05,
    );

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    const statusByTarget = Object.fromEntries(snapshots.map((s) => [s.targetId, s.status]));
    expect(statusByTarget["story-bad"]).toBe("error");
    expect(statusByTarget["story-good"]).toBe("queued");

    const goodSnapshot = snapshots.find((s) => s.targetId === "story-good");
    const [job] = await collectCaptureGroupJobs(connection, 1);
    expect(job!.snapshotIds).toEqual([goodSnapshot!.id]);
  });

  test("captures the same snapshots when it runs again", async ({
    mainBuild,
    captureConfiguration,
    connection,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");
    const targets = [
      { id: "story-a", title: "Story", name: "A" },
      { id: "story-b", title: "Story", name: "B" },
    ];

    await extractBuild(mainBuild.id, targets, [captureConfiguration], 0.05);
    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    await extractBuild(mainBuild.id, targets, [captureConfiguration], 0.05);

    expect(await dbClient.snapshots.findByBuild(mainBuild.id)).toEqual(snapshots);
    const [first, second] = await collectCaptureGroupJobs(connection, 2);
    expect(second!.snapshotIds).toEqual(first!.snapshotIds);
  });

  test("reports a story that fails to load once when it runs again", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball({ "story-a": { __throw: true } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");
    const targets = [{ id: "story-a", title: "Story", name: "A" }];

    await extractBuild(mainBuild.id, targets, [captureConfiguration], 0.05);
    await extractBuild(mainBuild.id, targets, [captureConfiguration], 0.05);

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshots).toHaveLength(1);
    expect(await dbClient.snapshotLogs.findBySnapshot(snapshots[0]!.id)).toHaveLength(1);
  });

  test("uses the build default diff threshold when a story has no override", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.diffThreshold).toBe(0.1);
  });

  test("resolves a story's parameters.ovr.diffThreshold override onto its snapshots", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball({ "story-a": { diffThreshold: 0.2 } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.diffThreshold).toBe(0.2);
  });

  test("resolves a story's parameters.ovr.diff.threshold over its deprecated diffThreshold", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball({
      "story-a": { diff: { threshold: 0.3 }, diffThreshold: 0.2 },
    });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.diffThreshold).toBe(0.3);
  });

  test("resolves each story's diff highlight from its override or the build's default", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball({
      "story-a": { diff: { highlight: "smart" } },
      "story-c": { diff: { highlight: "fuzzy" } },
    });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      ["story-a", "story-b", "story-c"].map((id) => ({ id, title: "Story", name: id })),
      [captureConfiguration],
      0.1,
      [],
      0,
      null,
      "auto",
      1,
      false,
      "exact",
    );

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(
      Object.fromEntries(snapshots.map((snapshot) => [snapshot.targetId, snapshot.diffHighlight])),
    ).toEqual({ "story-a": "smart", "story-b": "exact", "story-c": "exact" });
  });

  test("uses the build default wait when a story has no override", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
      [],
      500,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.waitForTimeout).toBe(500);
  });

  test("resolves a story's parameters.ovr.waitForTimeout override onto its snapshots", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball({ "story-a": { waitForTimeout: 2000 } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
      [],
      500,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.waitForTimeout).toBe(2000);
  });

  test("uses the build's screenshot stability when a story has no override", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
      [],
      0,
      null,
      "always",
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.screenshotStability).toBe("always");
  });

  test("resolves a story's parameters.ovr.screenshotStability override onto its snapshots", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball({ "story-a": { screenshotStability: "off" } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
      [],
      0,
      null,
      "always",
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.screenshotStability).toBe("off");
  });

  test("resolves each story's reducedMotion from its override or the build's default", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball({
      "story-a": { reducedMotion: false },
      "story-c": { reducedMotion: "sometimes" },
    });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      ["story-a", "story-b", "story-c"].map((id) => ({ id, title: "Story", name: id })),
      [captureConfiguration],
      0.1,
      [],
      0,
      null,
      "auto",
      1,
      true,
    );

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(
      Object.fromEntries(snapshots.map((snapshot) => [snapshot.targetId, snapshot.reducedMotion])),
    ).toEqual({ "story-a": false, "story-b": true, "story-c": true });
  });

  test("defaults reducedMotion to false", async ({ mainBuild, captureConfiguration }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.reducedMotion).toBe(false);
  });

  test("stores the build's device scale factor on its snapshots and capture-group jobs", async ({
    mainBuild,
    captureConfiguration,
    connection,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
      [],
      0,
      null,
      "auto",
      2,
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.deviceScaleFactor).toBe(2);
    const [job] = await collectCaptureGroupJobs(connection, 1);
    expect(job).toMatchObject({ deviceScaleFactor: 2, snapshotIds: [snapshot!.id] });
  });

  test("uses the build's external request allowlist when a story has no override", async ({
    mainBuild,
    captureConfiguration,
  }) => {
    const tarball = await buildArtifactTarball();
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.1,
      [],
      0,
      ["images.example.com"],
    );

    const [snapshot] = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshot!.externalRequestAllowlist).toEqual(["images.example.com"]);
  });

  test("resolves a story's parameters.ovr.blockExternalRequests override, capturing each allowlist in its own group", async ({
    mainBuild,
    captureConfiguration,
    connection,
  }) => {
    const tarball = await buildArtifactTarball({
      "story-open": { blockExternalRequests: false },
      "story-cdn": { blockExternalRequests: { allow: ["cdn.example.com"] } },
    });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      mainBuild.id,
      [
        { id: "story-open", title: "Story", name: "Open" },
        { id: "story-cdn", title: "Story", name: "Cdn" },
        { id: "story-default", title: "Story", name: "Default" },
      ],
      [captureConfiguration],
      0.1,
      [],
      0,
      ["images.example.com"],
    );

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    const allowlistByTarget = Object.fromEntries(
      snapshots.map((snapshot) => [snapshot.targetId, snapshot.externalRequestAllowlist]),
    );
    expect(allowlistByTarget).toEqual({
      "story-open": null,
      "story-cdn": ["cdn.example.com"],
      "story-default": ["images.example.com"],
    });

    const jobs = await collectCaptureGroupJobs(connection, 3);
    expect(
      Object.fromEntries(
        jobs.map((job) => [JSON.stringify(job.externalRequestAllowlist), job.snapshotIds]),
      ),
    ).toEqual(
      Object.fromEntries(
        snapshots.map((snapshot) => [
          JSON.stringify(snapshot.externalRequestAllowlist),
          [snapshot.id],
        ]),
      ),
    );
  });

  test("marks a story with parameters.ovr.skip as skipped instead of capturing it", async ({
    mainBuild,
    captureConfiguration,
    connection,
  }) => {
    const tarball = await buildArtifactTarball({ "story-a": { skip: true } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    const targets = [
      { id: "story-a", title: "Story", name: "A" },
      { id: "story-b", title: "Story", name: "B" },
    ];

    await extractBuild(mainBuild.id, targets, [captureConfiguration], 0.05);

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    const statusByTarget = Object.fromEntries(
      snapshots.map((snapshot) => [snapshot.targetId, snapshot.status]),
    );
    expect(statusByTarget).toEqual({ "story-a": "skipped", "story-b": "queued" });

    const [job] = await collectCaptureGroupJobs(connection, 1);
    expect(job!.snapshotIds).toEqual([
      snapshots.find((snapshot) => snapshot.targetId === "story-b")!.id,
    ]);
  });

  test("records the baseline a story with parameters.ovr.skip keeps", async ({
    mainBuild,
    featureBuild,
    captureConfiguration,
  }) => {
    const { viewportName: _, ...viewport } = captureConfiguration;
    const [baseline] = await dbClient.snapshots.createMany({
      values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
    });
    await dbClient.baselines.upsert({
      projectId: mainBuild.projectId,
      ...viewport,
      targetId: "story-a",
      snapshotId: baseline!.id,
      approvedBy: mainBuild.createdBy,
    });
    const tarball = await buildArtifactTarball({ "story-a": { skip: true } });
    await storage.uploadFile(featureBuild.artifactPath, tarball, "application/gzip");

    await extractBuild(
      featureBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.05,
    );

    const skipped = (await dbClient.snapshots.findByBuild(featureBuild.id)).find(
      (snapshot) => snapshot.status === "skipped",
    );
    expect(skipped).toMatchObject({ targetId: "story-a", baselineSnapshotId: baseline!.id });
  });

  test("creates one skipped snapshot per story, not one per viewport", async ({ mainBuild }) => {
    const tarball = await buildArtifactTarball({ "story-a": { skip: true } });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    const viewports = [
      { name: "desktop", browser: "chromium", viewportWidth: 1280, viewportHeight: 0 },
      { name: "mobile", browser: "chromium", viewportWidth: 390, viewportHeight: 0 },
    ];

    await extractBuild(
      mainBuild.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      viewports,
      0.05,
    );

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]).toMatchObject({ status: "skipped", viewportName: "desktop" });
  });

  test("finalizes a build when every story is skipped, instead of leaving it processing", async ({
    mainBuild,
    captureConfiguration,
    connection,
  }) => {
    const tarball = await buildArtifactTarball({
      "story-a": { skip: true },
      "story-b": { skip: true },
    });
    await storage.uploadFile(mainBuild.artifactPath, tarball, "application/gzip");

    const targets = [
      { id: "story-a", title: "Story", name: "A" },
      { id: "story-b", title: "Story", name: "B" },
    ];

    await extractBuild(mainBuild.id, targets, [captureConfiguration], 0.05);

    const snapshots = await dbClient.snapshots.findByBuild(mainBuild.id);
    expect(snapshots.every((snapshot) => snapshot.status === "skipped")).toBe(true);

    const [job] = await collectJobs<FinalizeJobPayload>(connection, QueueName.BUILD_FINALIZE, 1);
    expect(job).toEqual({ buildId: mainBuild.id });
  });

  describe("unaffected targets", () => {
    const seedBaseline = async (
      build: BaselineBuild,
      targetId: string,
      viewport: CaptureViewport,
    ): Promise<string> => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...viewport,
            viewportName: "baseline",
            targetId,
            targetTitle: "Story",
            targetName: targetId,
            status: "success",
            diffThreshold: 0.05,
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: build.projectId,
        ...viewport,
        targetId,
        snapshotId: snapshot!.id,
        approvedBy: build.createdBy,
      });
      return snapshot!.id;
    };

    const desktop = { browser: "chromium", viewportWidth: 1280, viewportHeight: 0 };
    const mobile = { browser: "chromium", viewportWidth: 390, viewportHeight: 0 };
    const viewports = [
      { name: "desktop", ...desktop },
      { name: "mobile", ...mobile },
    ];
    const targets = [
      { id: "story-a", title: "Story", name: "A" },
      { id: "story-b", title: "Story", name: "B" },
    ];

    test("keeps the baselines of an unaffected target by skipping each of its viewports", async ({
      mainBuild,
      featureBuild,
      connection,
    }) => {
      await seedBaseline(mainBuild, "story-a", desktop);
      await seedBaseline(mainBuild, "story-a", mobile);
      await storage.uploadFile(
        featureBuild.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(featureBuild.id, targets, viewports, 0.05, ["story-a"]);

      const snapshots = await dbClient.snapshots.findByBuild(featureBuild.id);
      const statuses = snapshots
        .map((snapshot) => `${snapshot.targetId}@${snapshot.viewportName}:${snapshot.status}`)
        .sort();
      expect(statuses).toEqual([
        "story-a@desktop:skipped",
        "story-a@mobile:skipped",
        "story-b@desktop:queued",
        "story-b@mobile:queued",
      ]);

      const [job] = await collectCaptureGroupJobs(connection, 1);
      expect(job!.snapshotIds.sort()).toEqual(
        snapshots
          .filter((snapshot) => snapshot.targetId === "story-b")
          .map((snapshot) => snapshot.id)
          .sort(),
      );
    });

    test("records the baseline each skipped snapshot keeps", async ({
      mainBuild,
      featureBuild,
    }) => {
      const desktopBaselineId = await seedBaseline(mainBuild, "story-a", desktop);
      const mobileBaselineId = await seedBaseline(mainBuild, "story-a", mobile);
      await storage.uploadFile(
        featureBuild.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(featureBuild.id, targets, viewports, 0.05, ["story-a"]);

      const snapshots = await dbClient.snapshots.findByBuild(featureBuild.id);
      const baselineByViewport = Object.fromEntries(
        snapshots.map((snapshot) => [
          `${snapshot.targetId}@${snapshot.viewportName}`,
          snapshot.baselineSnapshotId,
        ]),
      );
      expect(baselineByViewport).toEqual({
        "story-a@desktop": desktopBaselineId,
        "story-a@mobile": mobileBaselineId,
        "story-b@desktop": null,
        "story-b@mobile": null,
      });
    });

    test("counts the snapshots it will capture and the ones that keep their baseline", async ({
      mainBuild,
      featureBuild,
      metrics,
    }) => {
      await seedBaseline(mainBuild, "story-a", desktop);
      await seedBaseline(mainBuild, "story-a", mobile);
      await storage.uploadFile(
        featureBuild.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(featureBuild.id, targets, viewports, 0.05, ["story-a"]);

      const body = await metrics.scrape();
      expect(body).toContain('ovr_snapshots_created_total{status="queued"} 2');
      expect(body).toContain('ovr_snapshots_created_total{status="skipped"} 2');
    });

    test("captures an unaffected target on any viewport that has no baseline yet", async ({
      mainBuild,
      featureBuild,
    }) => {
      await seedBaseline(mainBuild, "story-a", desktop);
      await storage.uploadFile(
        featureBuild.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(featureBuild.id, [targets[0]!], viewports, 0.05, ["story-a"]);

      const snapshots = await dbClient.snapshots.findByBuild(featureBuild.id);
      const statusByViewport = Object.fromEntries(
        snapshots.map((snapshot) => [snapshot.viewportName, snapshot.status]),
      );
      expect(statusByViewport).toEqual({ desktop: "skipped", mobile: "queued" });
    });

    test("captures an unaffected target that had no baseline at the branch's merge base", async ({
      mainBuild,
      user,
    }) => {
      const mergeBase = await dbClient.builds.create({
        projectId: mainBuild.projectId,
        branch: "main",
        commitSha: "c".repeat(40),
        artifactPath: "builds/seed/merge-base",
        createdBy: user.id,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      await seedBaseline(mainBuild, "story-a", desktop);
      // Main added story-a's baseline after the branch was cut.
      await dbClient.baselineRevisions.create({
        projectId: mainBuild.projectId,
        ...desktop,
        targetId: "story-a",
        buildId: mainBuild.id,
        previousSnapshotId: null,
        replacedExisting: false,
        createdAt: mainBuild.createdAt,
      });
      const branchBuild = await dbClient.builds.create({
        projectId: mainBuild.projectId,
        branch: "feature/test",
        commitSha: "b".repeat(40),
        baseBuildId: mergeBase!.id,
        artifactPath: "builds/seed/branch",
        createdBy: user.id,
      });
      await storage.uploadFile(
        branchBuild!.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(branchBuild!.id, [targets[0]!], [viewports[0]!], 0.05, ["story-a"]);

      const [snapshot] = await dbClient.snapshots.findByBuild(branchBuild!.id);
      expect(snapshot).toMatchObject({ status: "queued", baselineSnapshotId: null });
    });

    test("keeps targets that are only unaffected since the base branch queued for the parent build", async ({
      mainBuild,
      stackedBuilds: { build },
      connection,
    }) => {
      await seedBaseline(mainBuild, "story-a", desktop);
      await seedBaseline(mainBuild, "story-c", desktop);
      await dbClient.stackedBuilds.setUnaffectedSinceParent(build.id, ["story-a", "story-b"]);
      await storage.uploadFile(
        build.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(
        build.id,
        [...targets, { id: "story-c", title: "Story", name: "C" }],
        [viewports[0]!],
        0.05,
        ["story-a", "story-c"],
      );

      const snapshots = await dbClient.snapshots.findByBuild(build.id);
      expect(snapshots).toMatchObject([
        { status: "skipped", queuedReason: null },
        { status: "queued", queuedReason: "parent_build_pending" },
        { status: "queued", queuedReason: null },
      ]);
      const [job] = await collectCaptureGroupJobs(connection, 1);
      expect(job!.snapshotIds).toEqual([snapshots[2]!.id]);
    });

    test("leaves targets it kept for the parent build out when it runs again after their release", async ({
      stackedBuilds: { build },
      connection,
    }) => {
      await dbClient.stackedBuilds.setUnaffectedSinceParent(build.id, ["story-a"]);
      await storage.uploadFile(
        build.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(build.id, targets, [viewports[0]!], 0.05);
      await dbClient.snapshots.clearQueuedReason(build.id);
      await extractBuild(build.id, targets, [viewports[0]!], 0.05);

      const [, affected] = await dbClient.snapshots.findByBuild(build.id);
      expect(await collectCaptureGroupJobs(connection, 2)).toMatchObject([
        { snapshotIds: [affected!.id] },
        { snapshotIds: [affected!.id] },
      ]);
    });

    test("does not use another project's baselines", async ({
      featureBuild,
      user,
      organization,
    }) => {
      const otherProject = await dbClient.projects.addProject({
        name: "Other",
        gitMainBranch: "main",
        organizationId: organization.id,
        creatorId: user.id,
      });
      const otherBuild = await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/other/artifact",
        createdBy: user.id,
      });
      await seedBaseline(otherBuild!, "story-a", desktop);
      await storage.uploadFile(
        featureBuild.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(featureBuild.id, [targets[0]!], [viewports[0]!], 0.05, ["story-a"]);

      const [snapshot] = await dbClient.snapshots.findByBuild(featureBuild.id);
      expect(snapshot!.status).toBe("queued");
    });

    test("finalizes the build when every target is unaffected and has its baselines", async ({
      mainBuild,
      featureBuild,
      connection,
    }) => {
      await seedBaseline(mainBuild, "story-a", desktop);
      await storage.uploadFile(
        featureBuild.artifactPath,
        await buildArtifactTarball(),
        "application/gzip",
      );

      await extractBuild(featureBuild.id, [targets[0]!], [viewports[0]!], 0.05, ["story-a"]);

      const [job] = await collectJobs<FinalizeJobPayload>(connection, QueueName.BUILD_FINALIZE, 1);
      expect(job).toEqual({ buildId: featureBuild.id });
    });
  });

  test("finalizes a stacked build that has no stories", async ({
    stackedBuilds: { build },
    captureConfiguration,
    connection,
  }) => {
    await storage.uploadFile(build.artifactPath, await buildArtifactTarball(), "application/gzip");

    await extractBuild(build.id, [], [captureConfiguration], 0.05);

    const finalizeQueue = new Queue(QueueName.BUILD_FINALIZE, queueOptions(connection));
    try {
      expect(await finalizeQueue.getJob(build.id)).toBeDefined();
    } finally {
      await finalizeQueue.close();
    }
  });

  test("leaves a stacked build with every story skipped to finish after it's compared", async ({
    stackedBuilds,
    captureConfiguration,
    connection,
  }) => {
    const { build } = stackedBuilds;
    const tarball = await buildArtifactTarball({ "story-a": { skip: true } });
    await storage.uploadFile(build.artifactPath, tarball, "application/gzip");

    await extractBuild(
      build.id,
      [{ id: "story-a", title: "Story", name: "A" }],
      [captureConfiguration],
      0.05,
    );

    const queue = new Queue(QueueName.BUILD_FINALIZE, queueOptions(connection));
    try {
      expect(await queue.getJob(build.id)).toBeUndefined();
    } finally {
      await queue.close();
    }
  });
});
