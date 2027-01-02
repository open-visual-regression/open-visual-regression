import assert from "node:assert";

import { Queue, Worker } from "bullmq";
import { v7 as uuidv7 } from "uuid";
import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import {
  projects,
  user as userTable,
  type BuildProcessingStatus,
  type DiffHighlight,
  type DiffProcessingStatus,
  type DiffReviewStatus,
  type SnapshotStatus,
} from "@ovr/db/schema";
import {
  QueueName,
  QueueUnavailableError,
  type RedisConnection,
  type CaptureGroupJobPayload,
  type ExtractJobPayload,
} from "@ovr/queue";
import { createBuildStatusSubscriber, type BuildStatusEvent } from "@ovr/queue/events";
import { enqueueCaptureGroups, enqueueExtract } from "@ovr/queue/producer";
import { storage } from "@ovr/storage";
import type { BlockExternalRequests } from "@ovr/storybook-compat/parameters";

import {
  cancelBuild,
  checkRebuildable,
  confirmBuildUpload,
  createBuild,
  findAncestorBuild,
  findBaselineBuild,
  finalizeBuild,
  getArtifactPath,
  publishStatus,
  rebuildBuild,
  rebuildSnapshots,
  updateBuildReviewStatus,
} from "../builds";
import { chooseParentBuild } from "../stackedBuilds";
import { describe, expect, test } from "./fixtures";

vi.mock("@ovr/queue/producer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ovr/queue/producer")>();
  return {
    ...actual,
    enqueueCaptureGroups: vi.fn<typeof actual.enqueueCaptureGroups>(actual.enqueueCaptureGroups),
    enqueueExtract: vi.fn<typeof actual.enqueueExtract>(actual.enqueueExtract),
  };
});

const collectExtractJob = async (connection: RedisConnection): Promise<ExtractJobPayload> => {
  const worker = new Worker<ExtractJobPayload>(QueueName.BUILD_EXTRACT, async (job) => job.data, {
    connection,
  });

  try {
    return await new Promise<ExtractJobPayload>((resolve, reject) => {
      worker.on("completed", (job) => resolve(job.data));
      worker.on("failed", (_job, error) => reject(error));
    });
  } finally {
    await worker.close();
  }
};

const findExtractJob = async (connection: RedisConnection, buildId: string) => {
  const queue = new Queue(QueueName.BUILD_EXTRACT, { connection });
  try {
    return await queue.getJob(buildId);
  } finally {
    await queue.close();
  }
};

const findCaptureGroups = async (
  connection: RedisConnection,
  buildId: string,
): Promise<CaptureGroupJobPayload[]> => {
  const queue = new Queue<CaptureGroupJobPayload>(QueueName.SNAPSHOT_CAPTURE, { connection });
  try {
    const jobs = await queue.getJobs(["waiting", "delayed", "prioritized"]);
    return jobs.map((job) => job.data).filter((data) => data.buildId === buildId);
  } finally {
    await queue.close();
  }
};

const findPublishStatusJob = async (connection: RedisConnection, buildId: string) => {
  const queue = new Queue(QueueName.GIT_STATUS_PUBLISH, { connection });
  try {
    const jobId = await queue.getDeduplicationJobId(buildId);
    return jobId ? await queue.getJob(jobId) : undefined;
  } finally {
    await queue.close();
  }
};

const findPublishCommitStatusJob = async (
  connection: RedisConnection,
  organizationId: string,
  commitSha: string,
) => {
  const queue = new Queue(QueueName.GIT_COMMIT_STATUS_PUBLISH, { connection });
  try {
    const jobId = await queue.getDeduplicationJobId(`${organizationId}:${commitSha}`);
    return jobId ? await queue.getJob(jobId) : undefined;
  } finally {
    await queue.close();
  }
};

type SeedDiffStatus = {
  processingStatus: DiffProcessingStatus;
  reviewStatus: DiffReviewStatus;
  pixelDiffCount?: number;
  diffPercent?: number;
};
type Viewport = {
  browser: string;
  viewportWidth: number;
  viewportHeight: number;
  viewportName: string;
};

const BRANCH = "feature/checkout";

const createBuildOnBranch = async (
  projectId: string,
  userId: string,
  branch: string,
  shaSeed: string,
): Promise<string> => {
  const result = await createBuild({ projectId, branch, commitSha: shaSeed.repeat(40) }, userId);
  assert(result.status === "ok");
  return result.data;
};

const uploadArtifact = (projectId: string, buildId: string) =>
  storage.uploadFile(getArtifactPath(projectId, buildId), Buffer.from(""), "application/gzip");

const seedDiffs = async (buildId: string, viewport: Viewport, statuses: SeedDiffStatus[]) => {
  for (const status of statuses) {
    const [snapshot] = await dbClient.snapshots.createMany({
      values: [{ buildId, ...viewport, targetId: crypto.randomUUID(), status: "success" }],
    });
    await dbClient.diffs.create({ snapshotId: snapshot!.id, ...status });
  }
};

const seedCaptureDurations = (buildId: string, viewport: Viewport, durationsMs: number[]) =>
  dbClient.snapshots.createMany({
    values: durationsMs.map((captureDurationMs) => ({
      buildId,
      ...viewport,
      targetId: crypto.randomUUID(),
      status: "success" as const,
      captureDurationMs,
    })),
  });

type SeedOptions = { branch?: string; processingStatus?: BuildProcessingStatus };

type BuildTimings = { startedAt: string | null; completedAt: string | null };

describe("builds", () => {
  describe("createBuild", () => {
    test("creates a queued build", async ({ project, user, connection }) => {
      const result = await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );

      assert(result.status === "ok");

      const buildId = result.data;

      const build = await dbClient.builds.findById(buildId);
      expect(build).toMatchObject({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        processingStatus: "queued",
        reviewStatus: "not_required",
        captureMode: "worker",
        artifactPath: getArtifactPath(project.id, buildId),
        createdBy: user.id,
      });

      expect(await findExtractJob(connection, buildId)).toBeUndefined();
    });

    test("reports to the combined status check when its project does", async ({
      project,
      user,
    }) => {
      await dbClient.projects.updateProject(project.id, { combinedStatusCheck: true });

      const result = await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(result.data)).toMatchObject({
        combinedStatusCheck: true,
      });
    });

    test("records the main-branch build at a branch build's merge base", async ({
      project,
      user,
      mainBuild,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");

      const result = await createBuild(
        {
          projectId: project.id,
          branch: "feature/x",
          commitSha: "b".repeat(40),
          baseBuildId: mainBuild.id,
        },
        user.id,
      );

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(result.data)).toMatchObject({
        baseBuildId: mainBuild.id,
      });
    });

    test("records the branch and commits a stacked build is based on", async ({
      project,
      user,
    }) => {
      const result = await createBuild(
        {
          projectId: project.id,
          branch: "feature/b",
          commitSha: "b".repeat(40),
          baseBranch: "feature/a",
          baseCommitShas: ["a2", "a1"],
        },
        user.id,
      );

      assert(result.status === "ok");
      expect(await dbClient.stackedBuilds.findByBuild(result.data)).toMatchObject({
        baseBranch: "feature/a",
        baseCommitShas: ["a2", "a1"],
        status: "waiting",
      });
    });

    test("treats a build whose pull request merges into the main branch like any other", async ({
      project,
      user,
    }) => {
      const result = await createBuild(
        {
          projectId: project.id,
          branch: "feature/a",
          commitSha: "b".repeat(40),
          baseBranch: "main",
          baseCommitShas: ["a1"],
        },
        user.id,
      );

      assert(result.status === "ok");
      expect(await dbClient.stackedBuilds.findByBuild(result.data)).toBeUndefined();
    });

    test("records a branch build's pull request number", async ({ project, user }) => {
      const result = await createBuild(
        {
          projectId: project.id,
          branch: "feature/x",
          commitSha: "b".repeat(40),
          pullRequestNumber: 42,
        },
        user.id,
      );

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(result.data)).toMatchObject({
        pullRequestNumber: 42,
      });
    });

    test.for([
      { case: "hasn't finished", branch: "main", processingStatus: "processing" },
      { case: "failed", branch: "main", processingStatus: "error" },
      { case: "isn't on the main branch", branch: "feature/y", processingStatus: "success" },
    ] as const)(
      "ignores a merge-base build that $case",
      async ({ branch, processingStatus }, { project, user }) => {
        const base = await dbClient.builds.create({
          projectId: project.id,
          branch,
          commitSha: "a".repeat(40),
          artifactPath: "builds/base/artifact",
          createdBy: user.id,
        });
        await dbClient.builds.updateProcessingStatus(base!.id, processingStatus);

        const result = await createBuild(
          {
            projectId: project.id,
            branch: "feature/x",
            commitSha: "b".repeat(40),
            baseBuildId: base!.id,
          },
          user.id,
        );

        assert(result.status === "ok");
        expect(await dbClient.builds.findById(result.data)).toMatchObject({ baseBuildId: null });
      },
    );

    test("ignores a merge-base build from another project", async ({
      project,
      organization,
      user,
    }) => {
      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
        })
        .returning();
      const otherBuild = await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/other/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.updateProcessingStatus(otherBuild!.id, "success");

      const result = await createBuild(
        {
          projectId: project.id,
          branch: "feature/x",
          commitSha: "b".repeat(40),
          baseBuildId: otherBuild!.id,
        },
        user.id,
      );

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(result.data)).toMatchObject({ baseBuildId: null });
    });

    test("doesn't give a main-branch build a merge base", async ({ project, user, mainBuild }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");

      const result = await createBuild(
        {
          projectId: project.id,
          branch: "main",
          commitSha: "b".repeat(40),
          baseBuildId: mainBuild.id,
        },
        user.id,
      );

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(result.data)).toMatchObject({ baseBuildId: null });
    });

    test("increments the project's total builds count", async ({ project, user }) => {
      await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );
      await createBuild(
        { projectId: project.id, branch: "main", commitSha: "b".repeat(40) },
        user.id,
      );

      const updated = await dbClient.projects.findById(project.id);
      expect(updated?.totalBuildsCount).toBe(project.totalBuildsCount + 2);
    });

    test("returns the existing build when the same build id is created again", async ({
      project,
      user,
    }) => {
      const input = {
        buildId: uuidv7(),
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
      };

      const first = await createBuild(input, user.id);
      const retried = await createBuild(input, user.id);

      expect(first).toEqual({ status: "ok", data: input.buildId });
      expect(retried).toEqual({ status: "ok", data: input.buildId });
      expect(await dbClient.builds.findById(input.buildId)).toMatchObject({
        processingStatus: "queued",
      });
      expect(await dbClient.builds.findMany({ projectIds: [project.id] })).toHaveLength(1);
      expect((await dbClient.projects.findById(project.id))?.totalBuildsCount).toBe(
        project.totalBuildsCount + 1,
      );
    });

    test("returns BUILD_ID_CONFLICT once the build's upload has been confirmed", async ({
      project,
      captureConfiguration,
      user,
    }) => {
      const input = {
        buildId: uuidv7(),
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
      };
      await createBuild(input, user.id);
      await dbClient.buildExtractDefaults.create({
        buildId: input.buildId,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
        unaffectedTargetIds: [],
      });

      expect(await createBuild(input, user.id)).toEqual({
        status: "error",
        error: "BUILD_ID_CONFLICT",
      });
    });

    test("returns BUILD_ID_CONFLICT when another user retries the build id", async ({
      project,
      user,
    }) => {
      const [otherUser] = await db
        .insert(userTable)
        .values({ id: uuidv7(), name: "Other User", email: `${uuidv7()}@example.com` })
        .returning();
      const input = {
        buildId: uuidv7(),
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
      };
      await createBuild(input, user.id);

      expect(await createBuild(input, otherUser!.id)).toEqual({
        status: "error",
        error: "BUILD_ID_CONFLICT",
      });
    });

    test("returns BUILD_ID_CONFLICT when the build is no longer queued", async ({
      project,
      user,
    }) => {
      const input = {
        buildId: uuidv7(),
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
      };
      await createBuild(input, user.id);
      await dbClient.builds.updateProcessingStatus(input.buildId, "success");

      expect(await createBuild(input, user.id)).toEqual({
        status: "error",
        error: "BUILD_ID_CONFLICT",
      });
    });

    test("returns BUILD_ID_CONFLICT when the retry window has passed", async ({
      project,
      user,
      advanceClock,
    }) => {
      const input = {
        buildId: uuidv7(),
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
      };
      await createBuild(input, user.id);
      advanceClock(2 * 60 * 60 * 1000);

      expect(await createBuild(input, user.id)).toEqual({
        status: "error",
        error: "BUILD_ID_CONFLICT",
      });
    });

    test("returns BUILD_ID_CONFLICT when the build id belongs to another project", async ({
      project,
      organization,
      user,
    }) => {
      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
        })
        .returning();
      const buildId = uuidv7();

      await createBuild(
        { buildId, projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );
      const result = await createBuild(
        { buildId, projectId: otherProject!.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );

      expect(result).toEqual({ status: "error", error: "BUILD_ID_CONFLICT" });
      expect(await dbClient.builds.findById(buildId)).toMatchObject({ projectId: project.id });
    });

    test("returns PROJECT_NOT_FOUND when the project does not exist", async ({ user }) => {
      const result = await createBuild(
        { projectId: crypto.randomUUID(), branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );

      expect(result).toEqual({ status: "error", error: "PROJECT_NOT_FOUND" });
    });

    test("cancels the older in-flight build on the branch, along with its unfinished work", async ({
      project,
      captureConfiguration,
      user,
    }) => {
      const superseded = await createBuildOnBranch(project.id, user.id, BRANCH, "a");
      await dbClient.builds.updateProcessingStatus(superseded, "processing");

      const [capturing] = await dbClient.snapshots.createMany({
        values: [
          { buildId: superseded, ...captureConfiguration, targetId: "story-a", status: "queued" },
        ],
      });
      const [captured] = await dbClient.snapshots.createMany({
        values: [
          { buildId: superseded, ...captureConfiguration, targetId: "story-b", status: "success" },
        ],
      });
      const pendingDiff = await dbClient.diffs.create({
        snapshotId: captured!.id,
        processingStatus: "pending",
        reviewStatus: "not_required",
      });

      const latest = await createBuildOnBranch(project.id, user.id, BRANCH, "b");

      expect(await dbClient.builds.findById(superseded)).toMatchObject({
        processingStatus: "canceled",
        canceledBy: null,
      });
      expect(await dbClient.snapshots.findById(capturing!.id)).toMatchObject({
        status: "canceled",
      });
      expect(await dbClient.snapshots.findById(captured!.id)).toMatchObject({ status: "success" });
      expect(await dbClient.diffs.findById(pendingDiff!.id)).toMatchObject({
        processingStatus: "canceled",
      });
      expect(await dbClient.builds.findById(latest)).toMatchObject({ processingStatus: "queued" });
    });

    test("frees the queue by dropping the superseded build's extract job", async ({
      project,
      captureConfiguration,
      user,
      connection,
    }) => {
      const superseded = await createBuildOnBranch(project.id, user.id, BRANCH, "a");
      await uploadArtifact(project.id, superseded);
      await confirmBuildUpload(superseded, {
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
      });
      expect(await findExtractJob(connection, superseded)).toBeDefined();

      await createBuildOnBranch(project.id, user.id, BRANCH, "b");

      expect(await findExtractJob(connection, superseded)).toBeUndefined();
    });

    test("publishes the superseded build's canceled status so watchers stop waiting", async ({
      project,
      user,
    }) => {
      const superseded = await createBuildOnBranch(project.id, user.id, BRANCH, "a");

      const events: BuildStatusEvent[] = [];
      const subscriber = createBuildStatusSubscriber((event) => events.push(event));
      await subscriber.ready;

      try {
        await createBuildOnBranch(project.id, user.id, BRANCH, "b");

        await vi.waitFor(() =>
          expect(events).toContainEqual(
            expect.objectContaining({ buildId: superseded, processingStatus: "canceled" }),
          ),
        );
      } finally {
        await subscriber.close();
      }
    });

    test("leaves an in-flight build on another branch running", async ({ project, user }) => {
      const otherBranch = await createBuildOnBranch(project.id, user.id, "feature/other", "a");

      await createBuildOnBranch(project.id, user.id, BRANCH, "b");

      expect(await dbClient.builds.findById(otherBranch)).toMatchObject({
        processingStatus: "queued",
      });
    });

    test.for(["success", "error"] as const)(
      "leaves a build that already finished as %s alone",
      async (processingStatus, { project, user }) => {
        const settled = await createBuildOnBranch(project.id, user.id, BRANCH, "a");
        await dbClient.builds.updateProcessingStatus(settled, processingStatus);

        await createBuildOnBranch(project.id, user.id, BRANCH, "b");

        expect(await dbClient.builds.findById(settled)).toMatchObject({ processingStatus });
      },
    );

    test("should let a main build finish its retries", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const retrying = await createBuildOnBranch(project.id, user.id, "main", "a");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: retrying, ...captureConfiguration, targetId: "target" }],
      });
      await dbClient.snapshotRetries.createMany({ values: [{ snapshotId: snapshot!.id }] });

      await createBuildOnBranch(project.id, user.id, "main", "b");

      expect(await dbClient.builds.findById(retrying)).toMatchObject({
        processingStatus: "queued",
      });
    });

    test("cancels nothing when the build has no branch to supersede on", async ({
      project,
      user,
    }) => {
      const inFlight = await createBuildOnBranch(project.id, user.id, "", "a");

      await createBuildOnBranch(project.id, user.id, "", "b");

      expect(await dbClient.builds.findById(inFlight)).toMatchObject({
        processingStatus: "queued",
      });
    });
  });

  describe("confirmBuildUpload", () => {
    test("enqueues an extract job with the targets and viewports once the artifact exists", async ({
      project,
      captureConfiguration,
      user,
      connection,
    }) => {
      const created = await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );
      assert(created.status === "ok");
      const buildId = created.data;

      await storage.uploadFile(
        getArtifactPath(project.id, buildId),
        Buffer.from(""),
        "application/gzip",
      );

      const targets = [
        { id: "story-a", title: "Story", name: "A" },
        { id: "story-b", title: "Story", name: "B" },
      ];

      const result = await confirmBuildUpload(buildId, {
        targets,
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
      });

      expect(result).toEqual({ status: "ok", data: undefined });

      const job = await collectExtractJob(connection);
      expect(job).toEqual({
        buildId,
        artifactPath: getArtifactPath(project.id, buildId),
        targets,
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
        externalRequestAllowlist: null,
        unaffectedTargetIds: [],
      });
    });

    test("persists and forwards the diff highlight the uploader set", async ({
      project,
      captureConfiguration,
      user,
      connection,
    }) => {
      const created = await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );
      assert(created.status === "ok");
      const buildId = created.data;
      await storage.uploadFile(
        getArtifactPath(project.id, buildId),
        Buffer.from(""),
        "application/gzip",
      );

      await confirmBuildUpload(buildId, {
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
        diffHighlight: "smart",
      });

      expect(await dbClient.buildExtractDefaults.findByBuild(buildId)).toMatchObject({
        diffHighlight: "smart",
      });
      expect((await collectExtractJob(connection)).diffHighlight).toBe("smart");
    });

    test("forwards and persists the unaffected targets that belong to the build", async ({
      project,
      captureConfiguration,
      user,
      connection,
    }) => {
      const created = await createBuild(
        { projectId: project.id, branch: "feature", commitSha: "a".repeat(40) },
        user.id,
      );
      assert(created.status === "ok");
      const buildId = created.data;

      await storage.uploadFile(
        getArtifactPath(project.id, buildId),
        Buffer.from(""),
        "application/gzip",
      );

      await confirmBuildUpload(buildId, {
        targets: [
          { id: "story-a", title: "Story", name: "A" },
          { id: "story-b", title: "Story", name: "B" },
        ],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
        unaffectedTargetIds: ["story-a", "not-in-this-build"],
      });

      const job = await collectExtractJob(connection);
      expect(job.unaffectedTargetIds).toEqual(["story-a"]);
      expect(await dbClient.buildExtractDefaults.findByBuild(buildId)).toMatchObject({
        unaffectedTargetIds: ["story-a"],
      });
    });

    test("persists the extract defaults so extraction can be replayed later", async ({
      project,
      captureConfiguration,
      user,
    }) => {
      const created = await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );
      assert(created.status === "ok");
      const buildId = created.data;

      await storage.uploadFile(
        getArtifactPath(project.id, buildId),
        Buffer.from(""),
        "application/gzip",
      );

      const targets = [{ id: "story-a", title: "Story", name: "A" }];

      await confirmBuildUpload(buildId, {
        targets,
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
        waitForTimeout: 1500,
        screenshotStability: "always",
        reducedMotion: true,
        deviceScaleFactor: 2,
      });

      expect(await dbClient.buildExtractDefaults.findByBuild(buildId)).toMatchObject({
        buildId,
        targets,
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
        waitForTimeout: 1500,
        screenshotStability: "always",
        reducedMotion: true,
        deviceScaleFactor: 2,
      });
    });

    test.for<[BlockExternalRequests | undefined, string[] | null]>([
      [undefined, null],
      [false, null],
      [true, []],
      [
        { allow: ["images.example.com", "*.cdn.example.com"] },
        ["*.cdn.example.com", "images.example.com"],
      ],
    ])(
      "stores blockExternalRequests %j as the allowlist %j and passes it to extract",
      async (
        [blockExternalRequests, allowlist],
        { project, captureConfiguration, user, connection },
      ) => {
        const created = await createBuild(
          { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
          user.id,
        );
        assert(created.status === "ok");
        const buildId = created.data;
        await storage.uploadFile(
          getArtifactPath(project.id, buildId),
          Buffer.from(""),
          "application/gzip",
        );

        await confirmBuildUpload(buildId, {
          targets: [{ id: "story-a", title: "Story", name: "A" }],
          viewports: [captureConfiguration],
          diffThreshold: 0.05,
          blockExternalRequests,
        });

        expect(await dbClient.buildExtractDefaults.findByBuild(buildId)).toMatchObject({
          externalRequestAllowlist: allowlist,
        });
        expect(await collectExtractJob(connection)).toMatchObject({
          externalRequestAllowlist: allowlist,
        });
      },
    );

    test("stays successful when the client retries the same confirmation", async ({
      project,
      captureConfiguration,
      user,
    }) => {
      const created = await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );
      assert(created.status === "ok");
      const buildId = created.data;

      await storage.uploadFile(
        getArtifactPath(project.id, buildId),
        Buffer.from(""),
        "application/gzip",
      );

      const input = {
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
      };

      await confirmBuildUpload(buildId, input);
      const retried = await confirmBuildUpload(buildId, input);

      expect(retried).toEqual({ status: "ok", data: undefined });
      expect(await dbClient.builds.findById(buildId)).toMatchObject({
        processingStatus: "queued",
        errorMessage: null,
      });
    });

    test("marks the build as failed with the reason when the queue is unavailable", async ({
      project,
      captureConfiguration,
      user,
    }) => {
      const created = await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );
      assert(created.status === "ok");
      const buildId = created.data;
      await uploadArtifact(project.id, buildId);
      vi.mocked(enqueueExtract).mockRejectedValueOnce(new QueueUnavailableError());

      const input = {
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
      };

      expect(await confirmBuildUpload(buildId, input)).toEqual({
        status: "error",
        error: "QUEUE_UNAVAILABLE",
      });
      expect(await dbClient.builds.findById(buildId)).toMatchObject({
        processingStatus: "error",
        errorMessage: "The build queue is unavailable: could not reach Redis",
      });

      expect(await confirmBuildUpload(buildId, input)).toEqual({
        status: "error",
        error: "BUILD_FAILED",
      });
      expect(await dbClient.builds.findById(buildId)).toMatchObject({
        errorMessage: "The build queue is unavailable: could not reach Redis",
      });
    });

    test("returns ARTIFACT_MISSING when the artifact was never uploaded", async ({
      project,
      captureConfiguration,
      user,
    }) => {
      const created = await createBuild(
        { projectId: project.id, branch: "main", commitSha: "a".repeat(40) },
        user.id,
      );
      assert(created.status === "ok");

      const result = await confirmBuildUpload(created.data, {
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
      });

      expect(result).toEqual({ status: "error", error: "ARTIFACT_MISSING" });
      expect(await dbClient.builds.findById(created.data)).toMatchObject({
        processingStatus: "queued",
      });
    });

    test("returns BUILD_NOT_FOUND when the build does not exist", async ({
      captureConfiguration,
    }) => {
      const result = await confirmBuildUpload(crypto.randomUUID(), {
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
      });

      expect(result).toEqual({ status: "error", error: "BUILD_NOT_FOUND" });
    });

    test("returns BUILD_CANCELED without queueing work when a newer build superseded this one mid-upload", async ({
      project,
      captureConfiguration,
      user,
      connection,
    }) => {
      const superseded = await createBuildOnBranch(project.id, user.id, BRANCH, "a");
      await uploadArtifact(project.id, superseded);

      await createBuildOnBranch(project.id, user.id, BRANCH, "b");

      const result = await confirmBuildUpload(superseded, {
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [captureConfiguration],
        diffThreshold: 0.05,
      });

      expect(result).toEqual({ status: "error", error: "BUILD_CANCELED" });
      expect(await findExtractJob(connection, superseded)).toBeUndefined();
    });
  });

  describe("findAncestorBuild", () => {
    const seed = async (
      projectId: string,
      userId: string,
      commitSha: string,
      { branch = "main", processingStatus = "success" }: SeedOptions = {},
    ) => {
      const build = await dbClient.builds.create({
        projectId,
        branch,
        commitSha,
        processingStatus,
        artifactPath: "builds/seed/artifact",
        createdBy: userId,
      });
      return build!.id;
    };

    test("returns the successful main build on the nearest listed commit", async ({
      project,
      user,
    }) => {
      await seed(project.id, user.id, "c1");
      const nearest = await seed(project.id, user.id, "c2");

      const result = await findAncestorBuild(project.id, ["c3", "c2", "c1"]);

      expect(result).toEqual({
        status: "ok",
        data: { build: { id: nearest, commitSha: "c2" }, mainBranch: "main" },
      });
    });

    test("skips builds that did not finish successfully", async ({ project, user }) => {
      const older = await seed(project.id, user.id, "c1");
      await seed(project.id, user.id, "c2", { processingStatus: "error" });
      await seed(project.id, user.id, "c3", { processingStatus: "canceled" });
      await seed(project.id, user.id, "c4", { processingStatus: "processing" });

      const result = await findAncestorBuild(project.id, ["c4", "c3", "c2", "c1"]);

      expect(result).toEqual({
        status: "ok",
        data: { build: { id: older, commitSha: "c1" }, mainBranch: "main" },
      });
    });

    test("only considers the project's main branch", async ({ project, user }) => {
      await seed(project.id, user.id, "c1", { branch: "feature" });

      expect(await findAncestorBuild(project.id, ["c1"])).toEqual({
        status: "ok",
        data: { build: null, mainBranch: "main" },
      });
    });

    test("picks the latest build when a commit was built more than once", async ({
      project,
      user,
    }) => {
      await seed(project.id, user.id, "c1");
      const latest = await seed(project.id, user.id, "c1");

      const result = await findAncestorBuild(project.id, ["c1"]);

      expect(result).toEqual({
        status: "ok",
        data: { build: { id: latest, commitSha: "c1" }, mainBranch: "main" },
      });
    });

    test("returns PROJECT_NOT_FOUND when the project does not exist", async () => {
      expect(await findAncestorBuild(crypto.randomUUID(), ["c1"])).toEqual({
        status: "error",
        error: "PROJECT_NOT_FOUND",
      });
    });
  });

  describe("chooseParentBuild", () => {
    type ParentBuildOptions = {
      branch?: string;
      processingStatus?: BuildProcessingStatus;
      snapshotStatus?: SnapshotStatus;
    };

    const seedParentBuild = async (
      projectId: string,
      userId: string,
      commitSha: string,
      { branch = "a", processingStatus = "success", snapshotStatus }: ParentBuildOptions = {},
    ) => {
      const build = await dbClient.builds.create({
        projectId,
        branch,
        commitSha,
        processingStatus,
        artifactPath: "builds/seed/artifact",
        createdBy: userId,
      });
      await dbClient.snapshots.createMany({
        values: snapshotStatus
          ? [{ buildId: build!.id, ...viewport, targetId: "a", status: snapshotStatus }]
          : [],
      });
      return build!.id;
    };

    const viewport = {
      browser: "chromium",
      viewportWidth: 1280,
      viewportHeight: 800,
      viewportName: "desktop",
    };

    const toStackedBuild = (projectId: string, isWaitOver = false) => ({
      projectId,
      branch: "b",
      commitSha: "b1",
      isWaitOver,
    });

    test("picks the newest build with every snapshot taken on the nearest commit", async ({
      project,
      user,
    }) => {
      await seedParentBuild(project.id, user.id, "a1", { snapshotStatus: "success" });
      const captured = await seedParentBuild(project.id, user.id, "a2", {
        processingStatus: "processing",
        snapshotStatus: "success",
      });
      await seedParentBuild(project.id, user.id, "a2", {
        processingStatus: "canceled",
        snapshotStatus: "canceled",
      });

      expect(await chooseParentBuild(toStackedBuild(project.id), ["a2", "a1"])).toEqual({
        parentBuildId: captured,
      });
    });

    test("waits for the build of the nearest commit to be uploaded", async ({ project, user }) => {
      const earlier = await seedParentBuild(project.id, user.id, "a1", {
        snapshotStatus: "success",
      });
      await seedParentBuild(project.id, user.id, "a2", { processingStatus: "queued" });

      expect(await chooseParentBuild(toStackedBuild(project.id), ["a2", "a1"])).toBeNull();
      expect(await chooseParentBuild(toStackedBuild(project.id, true), ["a2", "a1"])).toEqual({
        parentBuildId: earlier,
      });
    });

    test("moves to an earlier commit when the nearest is finalized without a build", async ({
      project,
      user,
    }) => {
      const earlier = await seedParentBuild(project.id, user.id, "a1", {
        snapshotStatus: "success",
      });
      await dbClient.commitFinalizations.finalize({
        organizationId: project.organizationId,
        commitSha: "a2",
      });

      expect(await chooseParentBuild(toStackedBuild(project.id), ["a2", "a1"])).toEqual({
        parentBuildId: earlier,
      });
    });

    test("waits for a nearest build whose snapshots are still being taken", async ({
      project,
      user,
    }) => {
      await seedParentBuild(project.id, user.id, "a1", { snapshotStatus: "success" });
      const nearest = await seedParentBuild(project.id, user.id, "a2", {
        processingStatus: "processing",
        snapshotStatus: "processing",
      });
      await dbClient.buildExtractDefaults.create({
        buildId: nearest,
        targets: [],
        viewports: [viewport],
        diffThreshold: 0.05,
      });

      expect(await chooseParentBuild(toStackedBuild(project.id), ["a2", "a1"])).toBeNull();
    });

    test("waits for a canceled build's replacement to be uploaded", async ({ project, user }) => {
      await seedParentBuild(project.id, user.id, "a1", { processingStatus: "canceled" });
      await seedParentBuild(project.id, user.id, "a1", { processingStatus: "queued" });

      expect(await chooseParentBuild(toStackedBuild(project.id), ["a1"])).toBeNull();
    });

    test("falls back when the nearest build failed", async ({ project, user }) => {
      await seedParentBuild(project.id, user.id, "a1", { snapshotStatus: "success" });
      await seedParentBuild(project.id, user.id, "a2", { processingStatus: "error" });

      expect(await chooseParentBuild(toStackedBuild(project.id), ["a2", "a1"])).toEqual({
        fallbackReason: "build_failed",
      });
    });

    test("ignores builds of the main branch and of the stacked branch itself", async ({
      project,
      user,
    }) => {
      await seedParentBuild(project.id, user.id, "a1", {
        branch: "main",
        snapshotStatus: "success",
      });
      await seedParentBuild(project.id, user.id, "a1", { branch: "b", snapshotStatus: "success" });

      expect(await chooseParentBuild(toStackedBuild(project.id, true), ["a1"])).toEqual({
        fallbackReason: "timed_out",
      });
    });

    test("falls back when the branch isn't based on any other commit", async ({ project }) => {
      expect(await chooseParentBuild(toStackedBuild(project.id), ["b1"])).toEqual({
        fallbackReason: "not_stacked",
      });
    });
  });

  describe("findBaselineBuild", () => {
    const seed = async (
      projectId: string,
      userId: string,
      { branch = "main", processingStatus = "success" }: SeedOptions = {},
    ) => {
      const build = await dbClient.builds.create({
        projectId,
        branch,
        commitSha: "a".repeat(40),
        processingStatus,
        artifactPath: "builds/seed/artifact",
        createdBy: userId,
      });
      return build!;
    };

    test("returns the latest successful build on the project's main branch", async ({
      project,
      user,
    }) => {
      await seed(project.id, user.id);
      const latest = await seed(project.id, user.id);

      expect(await findBaselineBuild(project)).toEqual({
        id: latest.id,
        commitSha: latest.commitSha,
        createdAt: latest.createdAt,
      });
    });

    test("skips builds that did not finish successfully", async ({ project, user }) => {
      const baseline = await seed(project.id, user.id);
      await seed(project.id, user.id, { processingStatus: "error" });
      await seed(project.id, user.id, { processingStatus: "canceled" });
      await seed(project.id, user.id, { processingStatus: "processing" });

      expect(await findBaselineBuild(project)).toMatchObject({ id: baseline.id });
    });

    test("only considers the project's main branch", async ({ project, user }) => {
      await seed(project.id, user.id, { branch: "feature" });

      expect(await findBaselineBuild(project)).toBeNull();
    });
  });

  describe("rebuildBuild", () => {
    const TARGETS = [{ id: "story-a", title: "Story", name: "A" }];
    const VIEWPORTS = [{ name: "desktop", browser: "chromium", viewportWidth: 1280 }];

    type SeedBuildOptions = {
      projectId: string;
      userId: string;
      branch?: string;
      processingStatus?: BuildProcessingStatus;
      withExtractDefaults?: boolean;
      withArtifact?: boolean;
      unaffectedTargetIds?: string[];
      diffHighlight?: DiffHighlight;
    };

    const seedSettledBuild = async ({
      projectId,
      userId,
      branch = "main",
      processingStatus = "success",
      withExtractDefaults = true,
      withArtifact = true,
      unaffectedTargetIds = [],
      diffHighlight,
    }: SeedBuildOptions) => {
      const created = await createBuild(
        {
          projectId,
          branch,
          commitSha: "a".repeat(40),
          name: "Add empty state",
          author: "Jordan Lee",
        },
        userId,
      );
      assert(created.status === "ok");
      const buildId = created.data;

      if (withArtifact) {
        await storage.uploadFile(
          getArtifactPath(projectId, buildId),
          Buffer.from("artifact-bytes"),
          "application/gzip",
        );
      }

      if (withExtractDefaults) {
        await dbClient.buildExtractDefaults.create({
          buildId,
          targets: TARGETS,
          viewports: VIEWPORTS,
          diffThreshold: 0.05,
          waitForTimeout: 1500,
          screenshotStability: "always",
          reducedMotion: true,
          deviceScaleFactor: 1.5,
          externalRequestAllowlist: ["images.example.com"],
          unaffectedTargetIds,
          diffHighlight,
        });
      }

      await dbClient.builds.updateProcessingStatus(buildId, processingStatus);

      return buildId;
    };

    test.for(["queued", "processing"] as const)(
      "returns NOT_SETTLED for a build that is still %s",
      async (processingStatus, { project, user }) => {
        const buildId = await seedSettledBuild({
          projectId: project.id,
          userId: user.id,
          processingStatus,
        });

        const result = await rebuildBuild(buildId, user.id);

        expect(result).toEqual({ status: "error", error: "NOT_SETTLED" });
      },
    );

    test.for(["success", "error", "canceled"] as const)(
      "creates a queued build carrying the source's commit and authorship from a %s build",
      async (processingStatus, { project, user }) => {
        const buildId = await seedSettledBuild({
          projectId: project.id,
          userId: user.id,
          processingStatus,
        });

        const result = await rebuildBuild(buildId, user.id);

        assert(result.status === "ok");
        expect(result.data).not.toBe(buildId);
        expect(await dbClient.builds.findById(result.data)).toMatchObject({
          projectId: project.id,
          branch: "main",
          commitSha: "a".repeat(40),
          name: "Add empty state",
          author: "Jordan Lee",
          processingStatus: "queued",
          reviewStatus: "not_required",
          buildType: "storybook",
          artifactPath: getArtifactPath(project.id, result.data),
          createdBy: user.id,
        });
      },
    );

    test("keeps reporting where the source build did after its project changes", async ({
      project,
      user,
    }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });
      await dbClient.projects.updateProject(project.id, { combinedStatusCheck: true });

      const result = await rebuildBuild(buildId, user.id);

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(result.data)).toMatchObject({
        combinedStatusCheck: false,
      });
    });

    test("carries the source's pull request number", async ({ project, user }) => {
      const created = await createBuild(
        {
          projectId: project.id,
          branch: "feature/x",
          commitSha: "b".repeat(40),
          pullRequestNumber: 42,
        },
        user.id,
      );
      assert(created.status === "ok");
      await storage.uploadFile(
        getArtifactPath(project.id, created.data),
        Buffer.from("artifact-bytes"),
        "application/gzip",
      );
      await dbClient.buildExtractDefaults.create({
        buildId: created.data,
        targets: TARGETS,
        viewports: VIEWPORTS,
        diffThreshold: 0.05,
      });
      await dbClient.builds.updateProcessingStatus(created.data, "success");

      const result = await rebuildBuild(created.data, user.id);

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(result.data)).toMatchObject({
        pullRequestNumber: 42,
      });
    });

    test("compares the rebuild against the same merge base as the source", async ({
      project,
      user,
      mainBuild,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");
      const created = await createBuild(
        {
          projectId: project.id,
          branch: "feature/x",
          commitSha: "b".repeat(40),
          baseBuildId: mainBuild.id,
        },
        user.id,
      );
      assert(created.status === "ok");
      await storage.uploadFile(
        getArtifactPath(project.id, created.data),
        Buffer.from("artifact-bytes"),
        "application/gzip",
      );
      await dbClient.buildExtractDefaults.create({
        buildId: created.data,
        targets: TARGETS,
        viewports: VIEWPORTS,
        diffThreshold: 0.05,
      });
      await dbClient.builds.updateProcessingStatus(created.data, "success");

      const result = await rebuildBuild(created.data, user.id);

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(result.data)).toMatchObject({
        baseBuildId: mainBuild.id,
      });
    });

    test("bases the rebuild on the same branch and commits as the source", async ({
      project,
      user,
    }) => {
      const created = await createBuild(
        {
          projectId: project.id,
          branch: "feature/b",
          commitSha: "b".repeat(40),
          baseBranch: "feature/a",
          baseCommitShas: ["a1"],
        },
        user.id,
      );
      assert(created.status === "ok");
      await storage.uploadFile(
        getArtifactPath(project.id, created.data),
        Buffer.from("artifact-bytes"),
        "application/gzip",
      );
      await confirmBuildUpload(created.data, {
        targets: TARGETS,
        viewports: VIEWPORTS,
        diffThreshold: 0.05,
        unaffectedSinceParentTargetIds: ["story-a", "not-uploaded"],
      });
      await dbClient.stackedBuilds.markReleasing(created.data, { fallbackReason: "build_failed" });
      await dbClient.builds.updateProcessingStatus(created.data, "success");

      const result = await rebuildBuild(created.data, user.id);

      assert(result.status === "ok");
      expect(await dbClient.stackedBuilds.findByBuild(result.data)).toMatchObject({
        baseBranch: "feature/a",
        baseCommitShas: ["a1"],
        status: "waiting",
        fallbackReason: null,
      });
      expect(await dbClient.stackedBuilds.findUnaffectedSinceParent(result.data)).toEqual([
        "story-a",
      ]);
    });

    test("copies the artifact so the rebuild survives the source being purged", async ({
      project,
      user,
    }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });

      const result = await rebuildBuild(buildId, user.id);
      assert(result.status === "ok");

      await storage.deletePrefix(`${project.id}/builds/${buildId}/`);

      expect(await storage.objectExists(getArtifactPath(project.id, result.data))).toBe(true);
    });

    test("copies the extract defaults so the rebuild can itself be rebuilt", async ({
      project,
      user,
    }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });

      const result = await rebuildBuild(buildId, user.id);
      assert(result.status === "ok");

      expect(await dbClient.buildExtractDefaults.findByBuild(result.data)).toMatchObject({
        targets: TARGETS,
        viewports: VIEWPORTS,
        diffThreshold: 0.05,
        waitForTimeout: 1500,
        screenshotStability: "always",
        reducedMotion: true,
        deviceScaleFactor: 1.5,
        externalRequestAllowlist: ["images.example.com"],
      });
    });

    test("keeps the source build's diff highlight", async ({ project, user, connection }) => {
      const buildId = await seedSettledBuild({
        projectId: project.id,
        userId: user.id,
        diffHighlight: "smart",
      });

      const result = await rebuildBuild(buildId, user.id);
      assert(result.status === "ok");

      expect(await dbClient.buildExtractDefaults.findByBuild(result.data)).toMatchObject({
        diffHighlight: "smart",
      });
      expect((await findExtractJob(connection, result.data))?.data.diffHighlight).toBe("smart");
    });

    test("enqueues an extract job for the rebuild", async ({ project, user, connection }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });

      const result = await rebuildBuild(buildId, user.id);
      assert(result.status === "ok");

      const job = await findExtractJob(connection, result.data);
      expect(job?.data).toEqual({
        buildId: result.data,
        artifactPath: getArtifactPath(project.id, result.data),
        targets: TARGETS,
        viewports: VIEWPORTS,
        diffThreshold: 0.05,
        waitForTimeout: 1500,
        screenshotStability: "always",
        reducedMotion: true,
        deviceScaleFactor: 1.5,
        externalRequestAllowlist: ["images.example.com"],
        unaffectedTargetIds: [],
      });
    });

    test("keeps the source build's unaffected targets, rebuilding what it captured", async ({
      project,
      user,
      connection,
    }) => {
      const buildId = await seedSettledBuild({
        projectId: project.id,
        userId: user.id,
        unaffectedTargetIds: ["story-a"],
      });

      const result = await rebuildBuild(buildId, user.id);
      assert(result.status === "ok");

      const job = await findExtractJob(connection, result.data);
      expect(job?.data.unaffectedTargetIds).toEqual(["story-a"]);
      expect(await dbClient.buildExtractDefaults.findByBuild(result.data)).toMatchObject({
        unaffectedTargetIds: ["story-a"],
      });
    });

    test("increments the project's total builds count", async ({ project, user }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });
      const before = (await dbClient.projects.findById(project.id))?.totalBuildsCount ?? 0;

      await rebuildBuild(buildId, user.id);

      const after = (await dbClient.projects.findById(project.id))?.totalBuildsCount ?? 0;
      expect(after).toBe(before + 1);
    });

    test("leaves the source build and its snapshots untouched", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId, ...captureConfiguration, targetId: "story-a", status: "success" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        processingStatus: "success",
        reviewStatus: "approved",
      });
      const sourceBefore = await dbClient.builds.findById(buildId);

      await rebuildBuild(buildId, user.id);

      expect(await dbClient.builds.findById(buildId)).toEqual(sourceBefore);
      expect(await dbClient.snapshots.findByBuild(buildId)).toHaveLength(1);
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "approved",
      });
      expect(await storage.objectExists(getArtifactPath(project.id, buildId))).toBe(true);
    });

    test("returns NOT_LATEST_ON_BRANCH when a newer build exists on the same branch", async ({
      project,
      user,
    }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });
      await seedSettledBuild({ projectId: project.id, userId: user.id });

      const result = await rebuildBuild(buildId, user.id);

      expect(result).toEqual({ status: "error", error: "NOT_LATEST_ON_BRANCH" });
    });

    test("rebuilds when the newer build is on a different branch", async ({ project, user }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });
      await seedSettledBuild({
        projectId: project.id,
        userId: user.id,
        branch: "feature/other",
      });

      const result = await rebuildBuild(buildId, user.id);

      expect(result.status).toBe("ok");
    });

    test("rebuilds when the newer build belongs to a different project", async ({
      organization,
      project,
      user,
    }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });
      const otherProject = await dbClient.projects.addProject({
        name: "Other Project",
        gitMainBranch: "main",
        organizationId: organization.id,
        creatorId: user.id,
      });
      await seedSettledBuild({ projectId: otherProject!.id, userId: user.id });

      const result = await rebuildBuild(buildId, user.id);

      expect(result.status).toBe("ok");
    });

    test("returns NOT_LATEST_ON_BRANCH for the source once its rebuild exists", async ({
      project,
      user,
    }) => {
      const buildId = await seedSettledBuild({ projectId: project.id, userId: user.id });

      const first = await rebuildBuild(buildId, user.id);
      assert(first.status === "ok");
      await dbClient.builds.updateProcessingStatus(first.data, "success");

      const second = await rebuildBuild(first.data, user.id);
      expect(second.status).toBe("ok");

      const source = await dbClient.builds.findById(buildId);
      expect(await checkRebuildable(source!)).toEqual({
        status: "error",
        error: "NOT_LATEST_ON_BRANCH",
      });
    });

    test("returns NO_EXTRACT_DEFAULTS for a build captured before they were stored", async ({
      project,
      user,
    }) => {
      const buildId = await seedSettledBuild({
        projectId: project.id,
        userId: user.id,
        withExtractDefaults: false,
      });

      const result = await rebuildBuild(buildId, user.id);

      expect(result).toEqual({ status: "error", error: "NO_EXTRACT_DEFAULTS" });
    });

    test("returns ARTIFACT_MISSING when retention has already purged the storybook", async ({
      project,
      user,
    }) => {
      const buildId = await seedSettledBuild({
        projectId: project.id,
        userId: user.id,
        withArtifact: false,
      });

      const before = (await dbClient.projects.findById(project.id))?.totalBuildsCount;

      const result = await rebuildBuild(buildId, user.id);

      expect(result).toEqual({ status: "error", error: "ARTIFACT_MISSING" });
      expect((await dbClient.projects.findById(project.id))?.totalBuildsCount).toBe(before);
    });

    test("returns BUILD_NOT_FOUND when the build does not exist", async ({ user }) => {
      const result = await rebuildBuild(crypto.randomUUID(), user.id);

      expect(result).toEqual({ status: "error", error: "BUILD_NOT_FOUND" });
    });
  });

  describe("rebuildSnapshots", () => {
    type SeedRebuildOptions = {
      projectId: string;
      userId: string;
      viewport: Viewport;
      branch?: string;
      processingStatus?: BuildProcessingStatus;
      errorMessage?: string;
      withArtifact?: boolean;
      browsers?: string[];
      targets?: { browser: string; targetId: string; viewportWidth: number }[];
      snapshotStatus?: "success" | "skipped";
      deviceScaleFactor?: number;
    };

    const seedFinalizedBuild = async ({
      projectId,
      userId,
      viewport,
      branch = "main",
      processingStatus = "success",
      errorMessage,
      withArtifact = true,
      browsers = ["chromium"],
      targets = browsers.map((browser, index) => ({
        browser,
        targetId: `story-${index}`,
        viewportWidth: viewport.viewportWidth,
      })),
      snapshotStatus = "success",
      deviceScaleFactor,
    }: SeedRebuildOptions) => {
      const created = await createBuild({ projectId, branch, commitSha: "b".repeat(40) }, userId);
      assert(created.status === "ok");
      const buildId = created.data;

      if (withArtifact) {
        await uploadArtifact(projectId, buildId);
      }

      const snapshots = await dbClient.snapshots.createMany({
        values: targets.map(({ browser, targetId, viewportWidth }) => ({
          buildId,
          ...viewport,
          browser,
          targetId,
          viewportWidth,
          status: snapshotStatus,
          deviceScaleFactor,
          imagePath: `${projectId}/builds/${buildId}/snapshots/${targetId}-${viewportWidth}-1.png`,
        })),
      });

      for (const snapshot of snapshots) {
        await dbClient.diffs.create({
          snapshotId: snapshot.id,
          processingStatus: "success",
          reviewStatus: "needs_review",
        });
      }

      await dbClient.builds.updateProcessingStatus(buildId, processingStatus, errorMessage);

      return { buildId, snapshots };
    };

    test.for(["queued", "processing"] as const)(
      "rebuilds a finished snapshot while the rest of the build is still %s, leaving the build status alone",
      async (processingStatus, { project, user, captureConfiguration }) => {
        const { buildId, snapshots } = await seedFinalizedBuild({
          projectId: project.id,
          userId: user.id,
          viewport: captureConfiguration,
          processingStatus,
          browsers: ["chromium", "firefox"],
        });
        await dbClient.snapshots.requeue(snapshots[1]!.id);
        await dbClient.diffs.removeBySnapshot(snapshots[1]!.id);

        const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

        expect(result).toEqual({ status: "ok", data: undefined });
        expect((await dbClient.snapshots.findById(snapshots[0]!.id))?.status).toBe("queued");
        expect(await dbClient.diffs.findBySnapshot(snapshots[0]!.id)).toBeUndefined();
        expect((await dbClient.builds.findById(buildId))?.processingStatus).toBe(processingStatus);
      },
    );

    test.for(["queued", "processing"] as const)(
      "returns NOT_SETTLED for a snapshot that is still %s",
      async (snapshotStatus, { project, user, captureConfiguration }) => {
        const { buildId, snapshots } = await seedFinalizedBuild({
          projectId: project.id,
          userId: user.id,
          viewport: captureConfiguration,
          processingStatus: "processing",
        });
        await dbClient.diffs.removeBySnapshot(snapshots[0]!.id);
        await dbClient.snapshots.updateStatus(snapshots[0]!.id, snapshotStatus);

        const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

        expect(result).toEqual({ status: "error", error: "NOT_SETTLED" });
      },
    );

    test("returns NOT_SETTLED for a captured snapshot whose diff is still pending", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        processingStatus: "processing",
      });
      const diff = await dbClient.diffs.findBySnapshot(snapshots[0]!.id);
      await dbClient.diffs.updateProcessingStatus(diff!.id, "pending");

      const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      expect(result).toEqual({ status: "error", error: "NOT_SETTLED" });
    });

    const seedTimedBuild = async (options: SeedRebuildOptions) => {
      const seeded = await seedFinalizedBuild({ ...options, processingStatus: "queued" });
      await dbClient.builds.startProcessing(seeded.buildId);
      const finished = await dbClient.builds.updateProcessingStatus(seeded.buildId, "success");
      assert(finished?.startedAt && finished.completedAt);
      return { ...seeded, timings: pickTimings(finished) };
    };

    const pickTimings = (build: BuildTimings) => ({
      startedAt: build.startedAt,
      completedAt: build.completedAt,
    });

    const findTimings = async (buildId: string) => {
      const build = await dbClient.builds.findById(buildId);
      assert(build);
      return pickTimings(build);
    };

    test("keeps the original timings while rebuilt snapshots process and after they finalize", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots, timings } = await seedTimedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
      });

      expect(await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id)).toEqual({
        status: "ok",
        data: undefined,
      });
      expect((await dbClient.builds.findById(buildId))?.processingStatus).toBe("queued");
      expect(await findTimings(buildId)).toEqual(timings);

      await finalizeBuild(buildId);

      expect((await dbClient.builds.findById(buildId))?.processingStatus).toBe("success");
      expect(await findTimings(buildId)).toEqual(timings);
    });

    test("rebuilds another snapshot while a rebuild is still processing, leaving the timings alone", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots, timings } = await seedTimedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        browsers: ["chromium", "firefox"],
      });
      await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      expect(await rebuildSnapshots(buildId, [snapshots[1]!.id], user.id)).toEqual({
        status: "ok",
        data: undefined,
      });
      expect(await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id)).toEqual({
        status: "error",
        error: "NOT_SETTLED",
      });
      expect(await findTimings(buildId)).toEqual(timings);
    });

    test("keeps the original timings when a rebuild fails to enqueue", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots, timings } = await seedTimedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
      });
      vi.mocked(enqueueCaptureGroups).mockRejectedValueOnce(new QueueUnavailableError());

      await expect(rebuildSnapshots(buildId, [snapshots[0]!.id], user.id)).rejects.toThrow();

      expect((await dbClient.builds.findById(buildId))?.processingStatus).toBe("error");
      expect(await findTimings(buildId)).toEqual(timings);
    });

    test("keeps the original timings when a rebuild is canceled", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots, timings } = await seedTimedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
      });
      await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      await cancelBuild(buildId, user.id);

      expect((await dbClient.builds.findById(buildId))?.processingStatus).toBe("canceled");
      expect(await findTimings(buildId)).toEqual(timings);
    });

    test("returns BUILD_CANCELED for a canceled build, whose writes the pipeline discards", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        processingStatus: "canceled",
      });

      const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      expect(result).toEqual({ status: "error", error: "BUILD_CANCELED" });
    });

    test("returns NOT_LATEST_ON_BRANCH once a newer build lands, so its baseline stands", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
      });
      await createBuildOnBranch(project.id, user.id, "main", "c");

      const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      expect(result).toEqual({ status: "error", error: "NOT_LATEST_ON_BRANCH" });
    });

    test("returns SNAPSHOT_SKIPPED for a story the build was told not to capture", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        snapshotStatus: "skipped",
      });

      const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      expect(result).toEqual({ status: "error", error: "SNAPSHOT_SKIPPED" });
    });

    test("returns SNAPSHOT_NOT_FOUND for a snapshot that belongs to another build", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
      });
      const other = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        branch: "feature/other",
      });

      const result = await rebuildSnapshots(buildId, [other.snapshots[0]!.id], user.id);

      expect(result).toEqual({ status: "error", error: "SNAPSHOT_NOT_FOUND" });
    });

    test("returns ARTIFACT_MISSING once the storybook has been cleaned up", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        withArtifact: false,
      });

      const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      expect(result).toEqual({ status: "error", error: "ARTIFACT_MISSING" });
    });

    test("returns BUILD_NOT_FOUND when the build does not exist", async ({ user }) => {
      const result = await rebuildSnapshots(crypto.randomUUID(), [crypto.randomUUID()], user.id);

      expect(result).toEqual({ status: "error", error: "BUILD_NOT_FOUND" });
    });

    test("requeues the snapshot and discards the capture it is replacing", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
      });
      const snapshot = snapshots[0]!;
      const diff = await dbClient.diffs.findBySnapshot(snapshot.id);
      await dbClient.diffReviews.upsertVote({
        diffId: diff!.id,
        reviewerId: user.id,
        vote: "approve",
      });
      await dbClient.snapshotLogs.createMany({
        values: [{ snapshotId: snapshot.id, level: "error", message: "flaked" }],
      });
      await dbClient.snapshotRetries.createMany({ values: [{ snapshotId: snapshot.id }] });

      const result = await rebuildSnapshots(buildId, [snapshot.id], user.id);

      assert(result.status === "ok");
      expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({
        status: "queued",
        captureAttempt: 2,
        imagePath: null,
        errorMessage: null,
      });
      expect(await dbClient.diffs.findBySnapshot(snapshot.id)).toBeUndefined();
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toEqual([]);
      expect(await dbClient.snapshotLogs.findBySnapshot(snapshot.id)).toEqual([]);
      expect(await dbClient.snapshotRetries.findBySnapshot(snapshot.id)).toBeUndefined();
    });

    test("puts the build back to queued and clears the error it reported", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        processingStatus: "error",
        errorMessage: "Some snapshots encountered an error",
      });

      const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      assert(result.status === "ok");
      expect(await dbClient.builds.findById(buildId)).toMatchObject({
        processingStatus: "queued",
        errorMessage: null,
      });
    });

    test("queues a capture group per browser, holding only the requested snapshots", async ({
      project,
      user,
      captureConfiguration,
      connection,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        browsers: ["chromium", "firefox", "webkit"],
      });
      const [chromium, firefox] = snapshots;

      const result = await rebuildSnapshots(buildId, [chromium!.id, firefox!.id], user.id);

      assert(result.status === "ok");
      const groups = await findCaptureGroups(connection, buildId);
      expect(groups).toHaveLength(2);
      expect(groups).toEqual(
        expect.arrayContaining([
          {
            buildId,
            browser: "chromium",
            externalRequestAllowlist: null,
            deviceScaleFactor: 1,
            snapshotIds: [chromium!.id],
            deadline: expect.any(Number),
          },
          {
            buildId,
            browser: "firefox",
            externalRequestAllowlist: null,
            deviceScaleFactor: 1,
            snapshotIds: [firefox!.id],
            deadline: expect.any(Number),
          },
        ]),
      );
    });

    test("captures a rebuilt snapshot at the device scale factor it was first captured at", async ({
      project,
      user,
      captureConfiguration,
      connection,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        deviceScaleFactor: 2,
      });

      const result = await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      assert(result.status === "ok");
      expect(await findCaptureGroups(connection, buildId)).toEqual([
        expect.objectContaining({ deviceScaleFactor: 2, snapshotIds: [snapshots[0]!.id] }),
      ]);
    });

    test("should start a new capture group rather than split a target's viewports across two", async ({
      project,
      user,
      captureConfiguration,
      connection,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        targets: [
          { browser: "chromium", targetId: "target-a", viewportWidth: 375 },
          { browser: "chromium", targetId: "target-a", viewportWidth: 768 },
          { browser: "chromium", targetId: "target-a", viewportWidth: 1280 },
          { browser: "chromium", targetId: "target-b", viewportWidth: 375 },
          { browser: "chromium", targetId: "target-b", viewportWidth: 768 },
          { browser: "chromium", targetId: "target-b", viewportWidth: 1280 },
          { browser: "chromium", targetId: "target-c", viewportWidth: 375 },
          { browser: "chromium", targetId: "target-c", viewportWidth: 768 },
          { browser: "chromium", targetId: "target-c", viewportWidth: 1280 },
          { browser: "chromium", targetId: "target-d", viewportWidth: 375 },
          { browser: "chromium", targetId: "target-d", viewportWidth: 768 },
          { browser: "chromium", targetId: "target-d", viewportWidth: 1280 },
        ],
      });
      const ids = snapshots.map((snapshot) => snapshot.id);

      const result = await rebuildSnapshots(buildId, ids, user.id);

      assert(result.status === "ok");
      const groups = await findCaptureGroups(connection, buildId);
      expect(groups.map((group) => group.snapshotIds)).toHaveLength(2);
      expect(groups.map((group) => group.snapshotIds)).toEqual(
        expect.arrayContaining([ids.slice(0, 9), ids.slice(9)]),
      );
    });

    test("leaves the snapshots it was not asked to rebuild alone", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        browsers: ["chromium", "firefox"],
      });
      const [target, untouched] = snapshots;

      const result = await rebuildSnapshots(buildId, [target!.id], user.id);

      assert(result.status === "ok");
      expect(await dbClient.snapshots.findById(untouched!.id)).toMatchObject({
        status: "success",
        captureAttempt: 1,
        imagePath: untouched!.imagePath,
      });
      expect(await dbClient.diffs.findBySnapshot(untouched!.id)).toBeDefined();
    });

    test("should stop counting a snapshot while it's rebuilt", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
        browsers: ["chromium", "firefox"],
      });
      await dbClient.buildSnapshotCounts.refresh(buildId);

      await rebuildSnapshots(buildId, [snapshots[0]!.id], user.id);

      expect(await dbClient.buildSnapshotCounts.findByBuild(buildId)).toEqual([
        { status: "needs_review", count: 1 },
      ]);
    });

    test("errors the build and its requeued snapshots when their capture can't be queued", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const { buildId, snapshots } = await seedFinalizedBuild({
        projectId: project.id,
        userId: user.id,
        viewport: captureConfiguration,
      });
      vi.mocked(enqueueCaptureGroups).mockRejectedValueOnce(new Error("queue unavailable"));

      await expect(rebuildSnapshots(buildId, [snapshots[0]!.id], user.id)).rejects.toThrow(
        "queue unavailable",
      );

      expect(await dbClient.builds.findById(buildId)).toMatchObject({
        processingStatus: "error",
        errorMessage: "queue unavailable",
      });
      expect(await dbClient.snapshots.findById(snapshots[0]!.id)).toMatchObject({
        status: "error",
      });
    });
  });

  describe("cancelBuild", () => {
    const seedSnapshot = async (
      buildId: string,
      viewport: Viewport,
      status: "queued" | "processing" | "success" | "error",
    ) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId, ...viewport, targetId: crypto.randomUUID(), status }],
      });
      return snapshot!;
    };

    test("cancels the build, its in-flight snapshots and pending diffs, and records who canceled it", async ({
      featureBuild,
      captureConfiguration,
      user,
    }) => {
      await dbClient.builds.updateProcessingStatus(featureBuild.id, "processing");

      const queuedSnapshot = await seedSnapshot(featureBuild.id, captureConfiguration, "queued");
      const processingSnapshot = await seedSnapshot(
        featureBuild.id,
        captureConfiguration,
        "processing",
      );
      const successSnapshot = await seedSnapshot(featureBuild.id, captureConfiguration, "success");
      const errorSnapshot = await seedSnapshot(featureBuild.id, captureConfiguration, "error");

      const pendingDiff = await dbClient.diffs.create({
        snapshotId: successSnapshot.id,
        processingStatus: "pending",
        reviewStatus: "not_required",
      });
      const doneDiff = await dbClient.diffs.create({
        snapshotId: errorSnapshot.id,
        processingStatus: "success",
        reviewStatus: "not_required",
      });

      const result = await cancelBuild(featureBuild.id, user.id);

      expect(result).toEqual({ status: "ok", data: undefined });

      expect(await dbClient.builds.findById(featureBuild.id)).toMatchObject({
        processingStatus: "canceled",
        canceledBy: user.id,
        errorMessage: null,
      });

      expect(await dbClient.snapshots.findById(queuedSnapshot.id)).toMatchObject({
        status: "canceled",
      });
      expect(await dbClient.snapshots.findById(processingSnapshot.id)).toMatchObject({
        status: "canceled",
      });
      expect(await dbClient.snapshots.findById(successSnapshot.id)).toMatchObject({
        status: "success",
      });
      expect(await dbClient.snapshots.findById(errorSnapshot.id)).toMatchObject({
        status: "error",
      });

      expect(await dbClient.diffs.findById(pendingDiff!.id)).toMatchObject({
        processingStatus: "canceled",
      });
      expect(await dbClient.diffs.findById(doneDiff!.id)).toMatchObject({
        processingStatus: "success",
      });
    });

    test("should count the snapshots captured before the build was canceled", async ({
      featureBuild,
      captureConfiguration,
      user,
    }) => {
      await seedSnapshot(featureBuild.id, captureConfiguration, "queued");
      await seedDiffs(featureBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
        { processingStatus: "pending", reviewStatus: "not_required" },
      ]);

      await cancelBuild(featureBuild.id, user.id);

      expect(await dbClient.buildSnapshotCounts.findByBuild(featureBuild.id)).toEqual([
        { status: "unchanged", count: 1 },
        { status: "canceled", count: 1 },
      ]);
    });

    test("enqueues a status publish so the commit check reflects the cancellation", async ({
      featureBuild,
      user,
      connection,
    }) => {
      await dbClient.builds.updateProcessingStatus(featureBuild.id, "processing");

      await cancelBuild(featureBuild.id, user.id);

      expect(await findPublishStatusJob(connection, featureBuild.id)).toBeDefined();
    });

    test("returns NOT_CANCELABLE when the build has already finished", async ({
      featureBuild,
      user,
    }) => {
      await dbClient.builds.updateResult(featureBuild.id, {
        processingStatus: "success",
        reviewStatus: "unchanged",
      });

      const result = await cancelBuild(featureBuild.id, user.id);

      expect(result).toEqual({ status: "error", error: "NOT_CANCELABLE" });
      expect(await dbClient.builds.findById(featureBuild.id)).toMatchObject({
        processingStatus: "success",
        canceledBy: null,
      });
    });

    test("returns BUILD_NOT_FOUND when the build does not exist", async ({ user }) => {
      const result = await cancelBuild(crypto.randomUUID(), user.id);

      expect(result).toEqual({ status: "error", error: "BUILD_NOT_FOUND" });
    });
  });

  describe("finalizeBuild", () => {
    test("leaves a canceled build canceled even when a late diff finishes", async ({
      featureBuild,
      captureConfiguration,
      user,
    }) => {
      await dbClient.builds.updateProcessingStatus(featureBuild.id, "processing");
      await cancelBuild(featureBuild.id, user.id);

      await seedDiffs(featureBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
      ]);

      await finalizeBuild(featureBuild.id);

      expect(await dbClient.builds.findById(featureBuild.id)).toMatchObject({
        processingStatus: "canceled",
      });
    });

    test("should count the build's snapshots by status", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
        { processingStatus: "success", reviewStatus: "unchanged" },
        { processingStatus: "error", reviewStatus: "not_required" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.buildSnapshotCounts.findByBuild(mainBuild.id)).toEqual([
        { status: "unchanged", count: 2 },
        { status: "error", count: 1 },
      ]);
    });

    test("should save the median duration for each browser and viewport of a main build", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const tablet = { ...captureConfiguration, viewportWidth: 768, viewportName: "tablet" };
      await seedCaptureDurations(mainBuild.id, captureConfiguration, [200, 500, 4000]);
      await seedCaptureDurations(mainBuild.id, tablet, [900]);
      await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "render-error",
            status: "success",
            captureDurationMs: 30_000,
            hasRenderError: true,
          },
        ],
      });

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.buildMedianCaptureDurations.findByBuild(mainBuild.id)).toEqual([
        { browser: "chromium", viewportWidth: 768, viewportHeight: 800, captureDurationMs: 900 },
        { browser: "chromium", viewportWidth: 1280, viewportHeight: 800, captureDurationMs: 500 },
      ]);
    });

    test("should replace the median durations when a build is finalized again", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedCaptureDurations(mainBuild.id, captureConfiguration, [200]);
      await finalizeBuild(mainBuild.id);
      await seedCaptureDurations(mainBuild.id, captureConfiguration, [400]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.buildMedianCaptureDurations.findByBuild(mainBuild.id)).toEqual([
        { browser: "chromium", viewportWidth: 1280, viewportHeight: 800, captureDurationMs: 300 },
      ]);
    });

    test("should save no median durations for a build on another branch", async ({
      featureBuild,
      captureConfiguration,
    }) => {
      await seedCaptureDurations(featureBuild.id, captureConfiguration, [200]);

      await finalizeBuild(featureBuild.id);

      expect(await dbClient.buildMedianCaptureDurations.findByBuild(featureBuild.id)).toEqual([]);
    });

    test("should finish the build when its median durations fail to save", async ({
      mainBuild,
    }) => {
      vi.spyOn(dbClient.buildMedianCaptureDurations, "refresh").mockRejectedValueOnce(
        new Error("connection lost"),
      );

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "success",
      });
    });

    test("marks the build as error when any diff errored", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
        { processingStatus: "error", reviewStatus: "not_required" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "error",
      });
    });

    test("marks the build's processing status as error ahead of review status when both are present", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "needs_review" },
        { processingStatus: "error", reviewStatus: "not_required" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "error",
        reviewStatus: "needs_review",
      });
    });

    test("marks the build review status as needs_review when any diff needs review", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
        { processingStatus: "success", reviewStatus: "needs_review" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "needs_review",
      });
    });

    test("marks the build review status as rejected when any diff is rejected, even if others need review", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "needs_review" },
        { processingStatus: "success", reviewStatus: "rejected" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        reviewStatus: "rejected",
      });
    });

    test("marks the build review status as rejected ahead of needs_review when both are present", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "rejected" },
        { processingStatus: "success", reviewStatus: "needs_review" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        reviewStatus: "rejected",
      });
    });

    test("marks the build review status as approved when any diff is approved and none need review or were rejected", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
        { processingStatus: "success", reviewStatus: "approved" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "approved",
      });
    });

    test("marks the build review status as unchanged when there are no diffs", async ({
      mainBuild,
    }) => {
      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "unchanged",
      });
    });

    test("marks the build review status as unchanged when every auto-resolved diff was unchanged", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
        { processingStatus: "success", reviewStatus: "unchanged" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "unchanged",
      });
    });

    test("marks the build review status as auto_approved when any auto-resolved diff was auto_approved", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
        { processingStatus: "success", reviewStatus: "auto_approved" },
      ]);

      await finalizeBuild(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "auto_approved",
      });
    });
  });

  describe("updateBuildReviewStatus", () => {
    test("leaves a still-processing build's processing status alone", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "processing");
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "approved" },
      ]);

      await updateBuildReviewStatus(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "processing",
        reviewStatus: "approved",
      });
    });

    test("marks the build review status as rejected when any diff is rejected, even while other snapshots are still queued", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "processing");
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "rejected" },
      ]);
      await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-b", status: "queued" },
        ],
      });

      await updateBuildReviewStatus(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "processing",
        reviewStatus: "rejected",
      });
    });

    test("should keep a build finished when it finishes during a vote", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "processing");
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "approved" },
      ]);
      const findByBuild = dbClient.diffs.findByBuild;
      vi.spyOn(dbClient.diffs, "findByBuild").mockImplementationOnce(async (buildId) => {
        await dbClient.builds.updateProcessingStatus(buildId, "success");
        return findByBuild(buildId);
      });

      await updateBuildReviewStatus(mainBuild.id);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "approved",
      });
    });

    test("leaves a canceled build canceled even when a diff is voted on", async ({
      featureBuild,
      captureConfiguration,
      user,
    }) => {
      await dbClient.builds.updateProcessingStatus(featureBuild.id, "processing");
      await cancelBuild(featureBuild.id, user.id);

      await seedDiffs(featureBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "approved" },
      ]);

      await updateBuildReviewStatus(featureBuild.id);

      expect(await dbClient.builds.findById(featureBuild.id)).toMatchObject({
        processingStatus: "canceled",
      });
    });

    test("does not publish a status update when the review status is unchanged", async ({
      mainBuild,
      captureConfiguration,
      connection,
    }) => {
      await seedDiffs(mainBuild.id, captureConfiguration, [
        { processingStatus: "success", reviewStatus: "unchanged" },
      ]);
      await dbClient.builds.updateResult(mainBuild.id, {
        processingStatus: "queued",
        reviewStatus: "unchanged",
      });

      await updateBuildReviewStatus(mainBuild.id);

      expect(await findPublishStatusJob(connection, mainBuild.id)).toBeUndefined();
    });
  });

  describe("publishStatus", () => {
    test("queues a publish for the build when each project posts its own status", async ({
      featureBuild,
      connection,
    }) => {
      await publishStatus(featureBuild.id);

      expect(await findPublishStatusJob(connection, featureBuild.id)).toBeDefined();
    });

    test("keeps queuing a publish for the build after its project moves to the combined check", async ({
      featureBuild,
      connection,
    }) => {
      await dbClient.projects.updateProject(featureBuild.projectId, { combinedStatusCheck: true });

      await publishStatus(featureBuild.id);

      expect(await findPublishStatusJob(connection, featureBuild.id)).toBeDefined();
    });

    test("queues one publish for the build's commit when it reports to the combined check", async ({
      project,
      user,
      organization,
      connection,
    }) => {
      await dbClient.projects.updateProject(project.id, { combinedStatusCheck: true });
      const created = await createBuild(
        { projectId: project.id, branch: "feature/x", commitSha: "e".repeat(40) },
        user.id,
      );
      assert(created.status === "ok");

      await publishStatus(created.data);

      expect(await findPublishStatusJob(connection, created.data)).toBeUndefined();
      expect(
        (await findPublishCommitStatusJob(connection, organization.id, "e".repeat(40)))?.data,
      ).toEqual({ organizationId: organization.id, commitSha: "e".repeat(40) });
    });
  });
});
