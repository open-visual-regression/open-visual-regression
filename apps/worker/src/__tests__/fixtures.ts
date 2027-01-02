import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";

import {
  Queue,
  Worker,
  type Job,
  type JobsOptions,
  type Processor,
  type WorkerOptions,
} from "bullmq";
import { v7 as uuidv7 } from "uuid";
import { test as vitest, vi } from "vitest";

import { photoPageFixture, uploadArtifactWithIframe, type PhotoPage } from "@ovr/capture/testing";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { organization, projects, user as userTable } from "@ovr/db/schema";
import { metricsFixture, type TestMetrics } from "@ovr/metrics/testing";
import { buildRedisConnection, QueueName, type RedisConnection } from "@ovr/queue";
import { enqueueCaptureGroups } from "@ovr/queue/producer";

import * as capture from "../handlers/capture";
import * as diff from "../handlers/diff";
import * as finalize from "../handlers/finalize";
import * as snapshotRetry from "../handlers/snapshotRetry";

export { describe, expect } from "vitest";

type Viewport = {
  browser: string;
  viewportWidth: number;
  viewportHeight: number;
  viewportName: string;
};

type Fixtures = {
  user: typeof userTable.$inferSelect;
  organization: typeof organization.$inferSelect;
  project: typeof projects.$inferSelect;
  captureConfiguration: Viewport;
  build: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
  /** A branch build that stopped moving after its only snapshot changed. */
  comparedBuild: {
    build: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
    snapshot: NonNullable<Awaited<ReturnType<typeof dbClient.snapshots.createMany>>[number]>;
  };
  connection: RedisConnection;
  openQueue: (name: QueueName) => Queue;
  openWorker: (
    name: QueueName,
    processor: Processor,
    options?: Omit<WorkerOptions, "connection">,
  ) => Worker;
  trackJob: <T extends Job>(job: T) => T;
  /** Runs a job whose first attempt fails with the error, and returns it as the worker saw it. */
  failJob: (error: Error, options?: JobsOptions) => Promise<Job>;
  photoPage: PhotoPage;
  /** Takes and compares a page's snapshot in a new build, and returns the build once it finishes. */
  runBuild: (
    branch: string,
    page: string,
  ) => Promise<NonNullable<Awaited<ReturnType<typeof dbClient.builds.findById>>>>;
  metrics: TestMetrics;
  /** Stands in for a launched browser. */
  childProcess: ChildProcess;
};

export const test = vitest.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  user: async ({}, use) => {
    const [created] = await db
      .insert(userTable)
      .values({ id: uuidv7(), name: "Test User", email: `${uuidv7()}@example.com` })
      .returning();
    await use(created!);
  },

  // eslint-disable-next-line no-empty-pattern
  organization: async ({}, use) => {
    const [created] = await db
      .insert(organization)
      .values({ id: uuidv7(), name: "Test Org", slug: uuidv7(), createdAt: new Date() })
      .returning();
    await use(created!);
  },

  project: async ({ user, organization }, use) => {
    const [created] = await db
      .insert(projects)
      .values({
        name: "Test Project",
        gitMainBranch: "main",
        organizationId: organization.id,
        creatorId: user.id,
      })
      .returning();
    await use(created!);
  },

  // eslint-disable-next-line no-empty-pattern
  captureConfiguration: async ({}, use) => {
    await use({
      browser: "chromium",
      viewportWidth: 1280,
      viewportHeight: 800,
      viewportName: "desktop",
    });
  },

  build: async ({ project, user }, use) => {
    const created = await dbClient.builds.create({
      projectId: project.id,
      branch: "main",
      commitSha: "a".repeat(40),
      artifactPath: "builds/seed/artifact",
      createdBy: user.id,
    });
    await use(created!);
  },

  comparedBuild: async ({ project, user, captureConfiguration }, use) => {
    const idleSince = "2020-01-01T00:00:00.000Z";
    const build = await dbClient.builds.create({
      projectId: project.id,
      branch: "feature",
      commitSha: "a".repeat(40),
      artifactPath: "builds/compared/artifact",
      createdBy: user.id,
      processingStatus: "processing",
      createdAt: idleSince,
    });
    const [snapshot] = await dbClient.snapshots.createMany({
      values: [
        {
          buildId: build!.id,
          ...captureConfiguration,
          targetId: "target-a",
          status: "success",
          updatedAt: idleSince,
        },
      ],
    });
    await dbClient.diffs.create({
      snapshotId: snapshot!.id,
      processingStatus: "success",
      reviewStatus: "needs_review",
      diffPercent: 1,
      updatedAt: idleSince,
    });
    await use({ build: build!, snapshot: snapshot! });
  },

  // eslint-disable-next-line no-empty-pattern
  connection: async ({}, use) => {
    const connection = buildRedisConnection(process.env.REDIS_URL ?? "redis://localhost:6379", {
      maxRetriesPerRequest: null,
    });

    await use(connection);

    await connection.quit();
  },

  openQueue: async ({ connection }, use) => {
    const queues: Queue[] = [];

    await use((name) => {
      const queue = new Queue(name, { connection });
      queues.push(queue);
      return queue;
    });

    await Promise.all(queues.map((queue) => queue.close()));
  },

  openWorker: async ({ connection }, use) => {
    const workers: Worker[] = [];

    await use((name, processor, options) => {
      const worker = new Worker(name, processor, { connection, ...options });
      workers.push(worker);
      return worker;
    });

    await Promise.all(workers.map((worker) => worker.close()));
  },

  // eslint-disable-next-line no-empty-pattern
  trackJob: async ({}, use) => {
    const jobs: Job[] = [];

    await use((job) => {
      jobs.push(job);
      return job;
    });

    await Promise.all(jobs.map((job) => job.remove()));
  },

  failJob: async ({ openQueue, openWorker, trackJob }, use) => {
    await use(async (error, options) => {
      const worker = openWorker(QueueName.SNAPSHOT_CAPTURE, async () => {
        throw error;
      });
      const failed = once(worker, "failed");

      trackJob(await openQueue(QueueName.SNAPSHOT_CAPTURE).add("job", {}, options));

      const [job] = await failed;
      return job;
    });
  },

  photoPage: photoPageFixture,

  runBuild: async ({ project, user, captureConfiguration, openWorker }, use) => {
    const { signal } = new AbortController();
    openWorker(QueueName.SNAPSHOT_CAPTURE, capture.createRun(signal));
    openWorker(QueueName.SNAPSHOT_DIFF, diff.run);
    openWorker(QueueName.SNAPSHOT_RETRY, snapshotRetry.createRun(signal));
    openWorker(QueueName.BUILD_FINALIZE, finalize.run);

    await use(async (branch, page) => {
      const id = uuidv7();
      const artifactPath = `builds/${id}/artifact`;
      await uploadArtifactWithIframe(artifactPath, page);
      await dbClient.builds.create({
        id,
        projectId: project.id,
        branch,
        commitSha: id.replaceAll("-", ""),
        artifactPath,
        createdBy: user.id,
      });
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: id, ...captureConfiguration, targetId: "target-a" }],
      });
      await enqueueCaptureGroups(id, [
        { browser: captureConfiguration.browser, snapshotIds: [snapshot!.id] },
      ]);

      return vi.waitUntil(
        async () => {
          const build = await dbClient.builds.findById(id);
          return build?.completedAt ? build : undefined;
        },
        { timeout: 20_000, interval: 100 },
      );
    });
  },

  metrics: metricsFixture,

  // eslint-disable-next-line no-empty-pattern
  childProcess: async ({}, use) => {
    const child = spawn("sleep", ["30"]);
    await use(child);
    child.kill();
  },
});
