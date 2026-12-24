import { setTimeout as sleep } from "node:timers/promises";

import { Queue, Worker, type Job } from "bullmq";
import type { Redis } from "ioredis";
import { vi } from "vitest";

import {
  cancelBuildJobs,
  countQueueJobs,
  enqueueCaptureGroup,
  enqueueCaptureGroups,
  enqueueDiff,
  enqueueExtract,
  enqueueFinalize,
  enqueueFlakySnapshotDispatch,
  enqueueFlakySnapshotScanMany,
  getJobNextRunAt,
  isJobRunning,
  enqueuePublishStatus,
  enqueuePublishCommitStatus,
  enqueuePurgeMany,
  QueueName,
  runCaptureGroupRetryFirst,
  scheduleJob,
  scheduleReaper,
  setPurgeConcurrency,
  type CaptureGroupJobPayload,
  type DiffJobPayload,
  type ExtractJobPayload,
  type FinalizeJobPayload,
  type GitStatusPublishJobPayload,
  type GitCommitStatusPublishJobPayload,
} from "../index";
import { describe, expect, test } from "./fixtures";

const processedByWorker = async <T extends object>(
  queueName: QueueName,
  connection: Redis,
  enqueue: () => Promise<unknown>,
): Promise<T> => {
  const worker = new Worker<T>(queueName, async (job) => job.data, { connection });

  try {
    const completed = new Promise<T>((resolve, reject) => {
      worker.on("completed", (job) => resolve(job.data));
      worker.on("failed", (_job, error) => reject(error));
    });

    await enqueue();
    const data = await completed;

    const queue = new Queue(queueName, { connection });
    try {
      const counts = await queue.getJobCounts("wait", "active", "delayed");
      const pending = Object.values(counts).reduce((sum, count) => sum + (count ?? 0), 0);
      expect(pending).toBe(0);
    } finally {
      await queue.close();
    }

    return data;
  } finally {
    await worker.close();
  }
};

describe("queue", () => {
  describe("enqueueExtract", () => {
    test("should deliver the payload to an extract worker and drain the queue", async ({
      connection,
    }) => {
      const payload: ExtractJobPayload = {
        buildId: "build-1",
        artifactPath: "builds/build-1/artifact.tar.gz",
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: [{ browser: "chromium", viewportWidth: 1280 }],
        diffThreshold: 0.05,
      };

      const data = await processedByWorker<ExtractJobPayload>(
        QueueName.BUILD_EXTRACT,
        connection,
        () => enqueueExtract(payload, connection),
      );

      expect(data).toEqual(payload);
    });
  });

  describe("enqueueCaptureGroup", () => {
    test("should deliver the payload to a capture worker and drain the queue", async ({
      connection,
    }) => {
      const payload: CaptureGroupJobPayload = {
        buildId: "build-1",
        browser: "chromium",
        snapshotIds: ["snapshot-1", "snapshot-2"],
      };

      const data = await processedByWorker<CaptureGroupJobPayload>(
        QueueName.SNAPSHOT_CAPTURE,
        connection,
        () => enqueueCaptureGroup(payload, connection),
      );

      expect(data).toEqual(payload);
    });
  });

  describe("enqueueDiff", () => {
    test("should deliver the payload to a diff worker and drain the queue", async ({
      connection,
    }) => {
      const payload: DiffJobPayload = { snapshotId: "snapshot-1", diffId: "diff-1" };

      const data = await processedByWorker<DiffJobPayload>(
        QueueName.SNAPSHOT_DIFF,
        connection,
        () => enqueueDiff(payload, connection),
      );

      expect(data).toEqual(payload);
    });
  });

  describe("enqueueFinalize", () => {
    test("should deliver the payload to a finalize worker and drain the queue", async ({
      connection,
    }) => {
      const payload: FinalizeJobPayload = { buildId: "build-1" };

      const data = await processedByWorker<FinalizeJobPayload>(
        QueueName.BUILD_FINALIZE,
        connection,
        () => enqueueFinalize(payload, connection),
      );

      expect(data).toEqual(payload);
    });
  });

  describe("enqueueFinalize again for the same build", () => {
    test("should finalize the build again after its earlier finalize completed", async ({
      connection,
    }) => {
      const payload: FinalizeJobPayload = { buildId: "build-refinalize" };

      await processedByWorker<FinalizeJobPayload>(QueueName.BUILD_FINALIZE, connection, () =>
        enqueueFinalize(payload, connection),
      );

      const data = await processedByWorker<FinalizeJobPayload>(
        QueueName.BUILD_FINALIZE,
        connection,
        () => enqueueFinalize(payload, connection),
      );

      expect(data).toEqual(payload);
    });

    test("should remove the job on final failure so a later finalize for the same build isn't dropped", async ({
      connection,
    }) => {
      const job = await enqueueFinalize({ buildId: "build-refinalize-failed" }, connection);
      try {
        expect(job.opts.removeOnFail).toBe(true);
      } finally {
        await job.remove();
      }
    });
  });

  describe("job retention", () => {
    test("should bound how many finished diff jobs are kept", async ({ connection, trackJob }) => {
      const job = trackJob(
        await enqueueDiff(
          { snapshotId: "snapshot-retention", diffId: "diff-retention" },
          connection,
        ),
      );

      expect(job.opts.removeOnComplete).toEqual({ age: 60 * 60, count: 1000 });
      expect(job.opts.removeOnFail).toEqual({ age: 7 * 24 * 60 * 60, count: 1000 });
    });

    test("should bound how many finished reaper runs are kept", async ({
      connection,
      openQueue,
    }) => {
      await scheduleReaper(connection);

      const [scheduler] = await openQueue(QueueName.BUILD_REAPER).getJobSchedulers();

      expect(scheduler?.template?.opts?.removeOnComplete).toEqual({ age: 60 * 60, count: 1000 });
    });
  });

  describe("enqueueCaptureGroups", () => {
    const groups = (buildId: string, count: number, snapshots = 1) =>
      Array.from({ length: count }, (_, index) => ({
        browser: "chromium",
        snapshotIds: [
          `${buildId}-${index + 1}`,
          ...Array.from(
            { length: snapshots - 1 },
            (_, snapshot) => `${buildId}-${index + 1}.${snapshot + 1}`,
          ),
        ],
      }));

    const enqueueAt = async <T>(at: number, enqueue: () => Promise<T>): Promise<T> => {
      const now = vi.spyOn(Date, "now").mockReturnValue(at);
      try {
        return await enqueue();
      } finally {
        now.mockRestore();
      }
    };

    const processingOrder = async (
      queue: Queue,
      jobs: Job<CaptureGroupJobPayload>[],
      timeout?: number,
    ) => {
      await vi.waitFor(
        async () =>
          expect(await Promise.all(jobs.map((job) => job.isCompleted()))).not.toContain(false),
        { timeout },
      );
      const processed = await Promise.all(jobs.map((job) => queue.getJob(job.id!)));
      return processed
        .sort((a, b) => a!.processedOn! - b!.processedOn!)
        .map((job) => (job!.data as CaptureGroupJobPayload).snapshotIds[0]);
    };

    test("should interleave a small build queued behind a large one under round-robin", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const jobs = [
        ...(await enqueueCaptureGroups("main", groups("main", 4), connection, "round-robin")),
        ...(await enqueueCaptureGroups("pr", groups("pr", 2), connection, "round-robin")),
      ].map(trackJob);

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "main-1",
        "pr-1",
        "main-2",
        "pr-2",
        "main-3",
        "main-4",
      ]);
    });

    test("should start a build queued mid-run at the current round under round-robin", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const jobs = (
        await enqueueCaptureGroups("main", groups("main", 4), connection, "round-robin")
      ).map(trackJob);

      openWorker(
        QueueName.SNAPSHOT_CAPTURE,
        async (job: Job<CaptureGroupJobPayload>) => {
          if (job.data.snapshotIds[0] === "main-2") {
            jobs.push(
              ...(await enqueueCaptureGroups("pr", groups("pr", 2), connection, "round-robin")).map(
                trackJob,
              ),
            );
          }
          await sleep(10);
        },
        { concurrency: 1 },
      );

      await vi.waitFor(() => expect(jobs).toHaveLength(6));
      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "main-1",
        "main-2",
        "main-3",
        "pr-1",
        "main-4",
        "pr-2",
      ]);
    });

    test("should run a small build queued behind a large one first under deadline", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const jobs = [
        ...(await enqueueCaptureGroups("main", groups("main", 4), connection, "deadline")),
        ...(await enqueueCaptureGroups("pr", groups("pr", 2), connection, "deadline")),
      ].map(trackJob);

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "pr-1",
        "pr-2",
        "main-1",
        "main-2",
        "main-3",
        "main-4",
      ]);
    });

    test("should keep a build queued after a large build's deadline behind it under deadline", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const queuedAt = Date.now();
      const jobs = (
        await enqueueCaptureGroups("main", groups("main", 4), connection, "deadline")
      ).map(trackJob);
      // main's 4 snapshots are due 20s after it was queued; pr is queued 30s later.
      const now = vi.spyOn(Date, "now").mockReturnValue(queuedAt + 30_000);
      try {
        jobs.push(
          ...(await enqueueCaptureGroups("pr", groups("pr", 1), connection, "deadline")).map(
            trackJob,
          ),
        );
      } finally {
        now.mockRestore();
      }

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "main-1",
        "main-2",
        "main-3",
        "main-4",
        "pr-1",
      ]);
    });

    test("should keep a build queued past a large build's max deadline behind it under deadline", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const queuedAt = Date.now();
      // main's 1500 snapshots are due after the 15 minute default max deadline, not 7500s.
      const jobs = (
        await enqueueCaptureGroups("main", groups("main", 3, 500), connection, "deadline")
      ).map(trackJob);
      // pr is queued 16 minutes later and due 5s after that, past main's deadline.
      jobs.push(
        ...(
          await enqueueAt(queuedAt + 16 * 60_000, () =>
            enqueueCaptureGroups("pr", groups("pr", 1), connection, "deadline"),
          )
        ).map(trackJob),
      );

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "main-1",
        "main-2",
        "main-3",
        "pr-1",
      ]);
    });

    test("should let builds pass a large build only within a configured max deadline under deadline", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const queuedAt = Date.now();
      // main is due 60s after it was queued; early is due at 35s and late at 95s.
      const jobs = (
        await enqueueCaptureGroups("main", groups("main", 3, 500), connection, "deadline", 1)
      ).map(trackJob);
      jobs.push(
        ...(
          await enqueueAt(queuedAt + 30_000, () =>
            enqueueCaptureGroups("early", groups("early", 1), connection, "deadline", 1),
          )
        ).map(trackJob),
      );
      jobs.push(
        ...(
          await enqueueAt(queuedAt + 90_000, () =>
            enqueueCaptureGroups("late", groups("late", 1), connection, "deadline", 1),
          )
        ).map(trackJob),
      );

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "early-1",
        "main-1",
        "main-2",
        "main-3",
        "late-1",
      ]);
    });

    test("should alternate a build's browsers under deadline", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const jobs = (
        await enqueueCaptureGroups(
          "main",
          [
            { browser: "chromium", snapshotIds: ["main-chromium-1"] },
            { browser: "chromium", snapshotIds: ["main-chromium-2"] },
            { browser: "webkit", snapshotIds: ["main-webkit-1"] },
            { browser: "webkit", snapshotIds: ["main-webkit-2"] },
          ],
          connection,
          "deadline",
        )
      ).map(trackJob);

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "main-chromium-1",
        "main-webkit-1",
        "main-chromium-2",
        "main-webkit-2",
      ]);
    });

    test("should run a retried group before the groups waiting their turn under deadline", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const [retried] = await enqueueCaptureGroups(
        "retried",
        groups("retried", 1),
        connection,
        "deadline",
      );
      const jobs = [
        trackJob(retried!),
        ...(await enqueueCaptureGroups("pr", groups("pr", 2), connection, "deadline")).map(
          trackJob,
        ),
      ];
      // pr is due sooner, but the retried group has already started.
      await runCaptureGroupRetryFirst(retried!);

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "retried-1",
        "pr-1",
        "pr-2",
      ]);
    });

    test("should give each browser its own rounds under round-robin", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const browserGroups = (buildId: string, browser: string, count: number) =>
        Array.from({ length: count }, (_, index) => ({
          browser,
          snapshotIds: [`${buildId}-${browser}-${index + 1}`],
        }));
      const jobs = [
        ...(await enqueueCaptureGroups(
          "main",
          [...browserGroups("main", "chromium", 2), ...browserGroups("main", "webkit", 2)],
          connection,
          "round-robin",
        )),
        ...(await enqueueCaptureGroups(
          "pr",
          [...browserGroups("pr", "chromium", 1), ...browserGroups("pr", "webkit", 1)],
          connection,
          "round-robin",
        )),
      ].map(trackJob);

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "main-chromium-1",
        "main-webkit-1",
        "pr-chromium-1",
        "pr-webkit-1",
        "main-chromium-2",
        "main-webkit-2",
      ]);
    });

    test("should run a retried group before the groups waiting their turn under round-robin", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const [retried] = await enqueueCaptureGroups(
        "retried",
        groups("retried", 1),
        connection,
        "round-robin",
      );
      const others = await Promise.all(
        ["a", "b", "c"].map((buildId) =>
          enqueueCaptureGroups(buildId, groups(buildId, 1), connection, "round-robin"),
        ),
      );
      const jobs = [retried!, ...others.flat()].map(trackJob);

      // Each other group outlasts half the retry's backoff, so the retry is due while b runs.
      const worker = openWorker(
        QueueName.SNAPSHOT_CAPTURE,
        async (job: Job<CaptureGroupJobPayload>) => {
          if (job.data.buildId === "retried" && job.attemptsMade === 0) {
            throw new Error("interrupted");
          }
          await sleep(job.data.buildId === "retried" ? 10 : 1500);
        },
        { concurrency: 1 },
      );
      worker.on("failed", (job) => void runCaptureGroupRetryFirst(job!));

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs, 10_000)).toEqual([
        "a-1",
        "b-1",
        "retried-1",
        "c-1",
      ]);
    }, 15_000);

    test("should run groups in the order they were added under fifo", async ({
      connection,
      openQueue,
      openWorker,
      trackJob,
    }) => {
      const jobs = [
        ...(await enqueueCaptureGroups("main", groups("main", 3), connection, "fifo")),
        ...(await enqueueCaptureGroups("pr", groups("pr", 1), connection, "fifo")),
      ].map(trackJob);

      openWorker(QueueName.SNAPSHOT_CAPTURE, () => sleep(10), { concurrency: 1 });

      expect(await processingOrder(openQueue(QueueName.SNAPSHOT_CAPTURE), jobs)).toEqual([
        "main-1",
        "main-2",
        "main-3",
        "pr-1",
      ]);
    });

    test("should leave no prioritized groups behind when the build is canceled", async ({
      connection,
      openQueue,
      trackJob,
    }) => {
      await enqueueCaptureGroups("superseded", groups("superseded", 3), connection, "round-robin");
      const [kept] = await enqueueCaptureGroups(
        "kept",
        groups("kept", 1),
        connection,
        "round-robin",
      );
      trackJob(kept!);

      await cancelBuildJobs([{ buildId: "superseded", diffIds: [] }], connection);

      const remaining = await openQueue(QueueName.SNAPSHOT_CAPTURE).getJobs(["prioritized"]);
      expect(remaining.map((job) => job.id)).toEqual([kept!.id]);
    });
  });

  describe("setPurgeConcurrency", () => {
    test("should run one purge job at a time across every worker", async ({
      connection,
      openQueue,
      openWorker,
    }) => {
      await setPurgeConcurrency(connection, 1);
      openWorker(QueueName.BUILD_PURGE, () => sleep(100), { concurrency: 2 });
      openWorker(QueueName.BUILD_PURGE, () => sleep(100), { concurrency: 2 });
      const queue = openQueue(QueueName.BUILD_PURGE);

      await enqueuePurgeMany(
        ["a", "b", "c", "d"].map((projectId) => ({ projectId })),
        connection,
      );
      await vi.waitFor(
        async () => expect(await queue.getJobCounts("completed")).toEqual({ completed: 4 }),
        { timeout: 5000 },
      );

      const runs = (await queue.getJobs(["completed"]))
        .map((job) => ({ start: job.processedOn!, end: job.finishedOn! }))
        .sort((a, b) => a.start - b.start);
      const overlapping = runs.filter(
        (run, index) => index > 0 && run.start < runs[index - 1]!.end,
      );
      expect(overlapping).toEqual([]);
    });
  });

  describe("enqueuePublishStatus", () => {
    test("should remove the job on final failure so a later publish for the same build isn't dropped", async ({
      connection,
    }) => {
      const job = await enqueuePublishStatus({ buildId: "build-removeonfail" }, connection);
      try {
        expect(job.opts.removeOnFail).toBe(true);
      } finally {
        await job.remove();
      }
    });

    test("should publish the build again when it changes while its earlier publish is running", async ({
      connection,
    }) => {
      const payload: GitStatusPublishJobPayload = { buildId: "build-republish-while-active" };
      let releaseFirstPublish = () => {};
      const firstPublishReleased = new Promise<void>((resolve) => {
        releaseFirstPublish = resolve;
      });
      const publish = vi
        .fn<(payload: GitStatusPublishJobPayload) => Promise<void>>()
        .mockReturnValueOnce(firstPublishReleased);
      const worker = new Worker<GitStatusPublishJobPayload>(
        QueueName.GIT_STATUS_PUBLISH,
        async (job) => publish(job.data),
        { connection },
      );

      try {
        await enqueuePublishStatus(payload, connection);
        await vi.waitFor(() => expect(publish).toHaveBeenCalledTimes(1));

        await enqueuePublishStatus(payload, connection);
        releaseFirstPublish();

        await vi.waitFor(() => expect(publish).toHaveBeenNthCalledWith(2, payload));
      } finally {
        await worker.close();
      }
    });
  });

  describe("enqueuePublishCommitStatus", () => {
    test("should queue one publish for a commit however many of its builds change", async ({
      connection,
      openQueue,
    }) => {
      const queue = openQueue(QueueName.GIT_COMMIT_STATUS_PUBLISH);
      const payload: GitCommitStatusPublishJobPayload = {
        organizationId: "org-a",
        commitSha: "a".repeat(40),
      };

      try {
        await enqueuePublishCommitStatus(payload, connection);
        await enqueuePublishCommitStatus(payload, connection);
        await enqueuePublishCommitStatus({ ...payload, commitSha: "b".repeat(40) }, connection);
        await enqueuePublishCommitStatus({ ...payload, organizationId: "org-b" }, connection);

        const jobs = await queue.getJobs(["waiting"]);
        expect(jobs.map((job) => job.data)).toHaveLength(3);
        expect(jobs[0]?.opts.removeOnFail).toBe(true);
      } finally {
        await queue.obliterate({ force: true });
      }
    });

    test("should publish the commit again when it changes while its earlier publish is running", async ({
      connection,
    }) => {
      const payload: GitCommitStatusPublishJobPayload = {
        organizationId: "org-a",
        commitSha: "c".repeat(40),
      };
      let releaseFirstPublish = () => {};
      const firstPublishReleased = new Promise<void>((resolve) => {
        releaseFirstPublish = resolve;
      });
      const publish = vi
        .fn<(payload: GitCommitStatusPublishJobPayload) => Promise<void>>()
        .mockReturnValueOnce(firstPublishReleased);
      const worker = new Worker<GitCommitStatusPublishJobPayload>(
        QueueName.GIT_COMMIT_STATUS_PUBLISH,
        async (job) => publish(job.data),
        { connection },
      );

      try {
        await enqueuePublishCommitStatus(payload, connection);
        await vi.waitFor(() => expect(publish).toHaveBeenCalledTimes(1));

        await enqueuePublishCommitStatus(payload, connection);
        releaseFirstPublish();

        await vi.waitFor(() => expect(publish).toHaveBeenNthCalledWith(2, payload));
      } finally {
        await worker.close();
      }
    });
  });

  describe("enqueueFlakySnapshotScanMany", () => {
    test("should queue one scan per project even when a project is dispatched again before its scan runs", async ({
      connection,
      openQueue,
    }) => {
      const queue = openQueue(QueueName.FLAKY_SNAPSHOT_SCAN);

      await enqueueFlakySnapshotScanMany(
        [{ projectId: "project-a" }, { projectId: "project-b" }],
        connection,
      );
      await enqueueFlakySnapshotScanMany([{ projectId: "project-a" }], connection);

      try {
        const waiting = await queue.getWaiting();
        const projectIds = waiting.map((job): string => job.data.projectId);
        expect(projectIds.sort()).toEqual(["project-a", "project-b"]);
      } finally {
        await queue.obliterate({ force: true });
      }
    });
  });

  describe("scheduleJob", () => {
    test("should run the flaky detection dispatch on the given cron pattern", async ({
      connection,
      openQueue,
    }) => {
      await scheduleJob(connection, "flaky_detection", "0 */6 * * *");

      const [scheduler] = await openQueue(QueueName.FLAKY_SNAPSHOT_DISPATCH).getJobSchedulers();

      expect(scheduler?.pattern).toBe("0 */6 * * *");
    });

    test("should stop running the flaky detection dispatch once no cron pattern is given", async ({
      connection,
      openQueue,
    }) => {
      await scheduleJob(connection, "flaky_detection", "0 */6 * * *");
      await scheduleJob(connection, "flaky_detection", null);

      expect(await openQueue(QueueName.FLAKY_SNAPSHOT_DISPATCH).getJobSchedulers()).toEqual([]);
    });
  });

  describe("getJobNextRunAt", () => {
    test("should report when the flaky detection dispatch is next scheduled to run", async ({
      connection,
      openQueue,
    }) => {
      await scheduleJob(connection, "flaky_detection", "0 */6 * * *");

      try {
        const [scheduler] = await openQueue(QueueName.FLAKY_SNAPSHOT_DISPATCH).getJobSchedulers();

        expect(await getJobNextRunAt(connection, "flaky_detection")).toEqual(
          new Date(scheduler!.next!),
        );
      } finally {
        await openQueue(QueueName.FLAKY_SNAPSHOT_DISPATCH).obliterate({ force: true });
      }
    });

    test("should keep the next scheduled run when a dispatch is run now", async ({
      connection,
      openQueue,
    }) => {
      await scheduleJob(connection, "flaky_detection", "0 */6 * * *");

      try {
        const nextRunAt = await getJobNextRunAt(connection, "flaky_detection");
        await enqueueFlakySnapshotDispatch(connection);

        expect(await getJobNextRunAt(connection, "flaky_detection")).toEqual(nextRunAt);
      } finally {
        await openQueue(QueueName.FLAKY_SNAPSHOT_DISPATCH).obliterate({ force: true });
      }
    });

    test("should report no next run when flaky detection is not scheduled", async ({
      connection,
    }) => {
      expect(await getJobNextRunAt(connection, "flaky_detection")).toBeNull();
    });
  });

  describe("isJobRunning", () => {
    test("should not count flaky detection as running when nothing is queued", async ({
      connection,
    }) => {
      expect(await isJobRunning(connection, "flaky_detection")).toBe(false);
    });

    test("should not count the scheduler's next run as running", async ({
      connection,
      openQueue,
    }) => {
      await scheduleJob(connection, "flaky_detection", "0 */6 * * *");

      try {
        expect(await isJobRunning(connection, "flaky_detection")).toBe(false);
      } finally {
        await openQueue(QueueName.FLAKY_SNAPSHOT_DISPATCH).obliterate({ force: true });
      }
    });

    test("should count flaky detection as running while a dispatch is queued", async ({
      connection,
      openQueue,
    }) => {
      await enqueueFlakySnapshotDispatch(connection);

      try {
        expect(await isJobRunning(connection, "flaky_detection")).toBe(true);
      } finally {
        await openQueue(QueueName.FLAKY_SNAPSHOT_DISPATCH).obliterate({ force: true });
      }
    });

    test("should count flaky detection as running while project scans are queued", async ({
      connection,
      openQueue,
    }) => {
      await enqueueFlakySnapshotScanMany([{ projectId: "project-a" }], connection);

      try {
        expect(await isJobRunning(connection, "flaky_detection")).toBe(true);
      } finally {
        await openQueue(QueueName.FLAKY_SNAPSHOT_SCAN).obliterate({ force: true });
      }
    });
  });

  describe("countQueueJobs", () => {
    const countOf = async (
      connection: Parameters<typeof countQueueJobs>[0],
      queue: QueueName,
      state: string,
    ) =>
      (await countQueueJobs(connection)).find((row) => row.queue === queue && row.state === state)
        ?.count;

    test("should report every queue in every state, even when empty", async ({ connection }) => {
      const counts = await countQueueJobs(connection);

      expect(counts).toHaveLength(Object.values(QueueName).length * 6);
      expect(counts).toContainEqual({ queue: QueueName.BUILD_EXTRACT, state: "waiting", count: 0 });
    });

    test("should count round-robin capture groups as prioritized rather than waiting", async ({
      connection,
      trackJob,
    }) => {
      const jobs = await enqueueCaptureGroups(
        "build-a",
        [
          { browser: "chromium", snapshotIds: ["a-1"] },
          { browser: "chromium", snapshotIds: ["a-2"] },
        ],
        connection,
        "round-robin",
      );
      jobs.map(trackJob);

      expect(await countOf(connection, QueueName.SNAPSHOT_CAPTURE, "prioritized")).toBe(2);
      expect(await countOf(connection, QueueName.SNAPSHOT_CAPTURE, "waiting")).toBe(0);
    });

    test("should count a job waiting in a fifo queue", async ({ connection, trackJob }) => {
      trackJob(await enqueueDiff({ snapshotId: "snapshot-a", diffId: "diff-a" }, connection));

      expect(await countOf(connection, QueueName.SNAPSHOT_DIFF, "waiting")).toBe(1);
    });
  });
});
