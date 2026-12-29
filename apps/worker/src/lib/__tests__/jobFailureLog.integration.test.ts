import type { Processor } from "bullmq";
import { vi } from "vitest";

import { ShutdownInterruptError } from "@ovr/capture/snapshots";
import { createLogger } from "@ovr/logger";
import { QueueName } from "@ovr/queue";

import { describe, expect, test } from "../../__tests__/fixtures";
import { logJobFailure } from "../jobFailureLog";

const QUEUE = QueueName.SNAPSHOT_CAPTURE;

describe("logJobFailure", () => {
  test("should log a shutdown interruption as info until the final attempt", async ({
    openQueue,
    openWorker,
    trackJob,
  }) => {
    const logger = createLogger("worker");
    const logInfo = vi.spyOn(logger, "info");
    const logError = vi.spyOn(logger, "error");
    const error = new ShutdownInterruptError("interrupted");
    const worker = openWorker(QUEUE, async () => {
      throw error;
    });
    worker.on("failed", (job, err) => logJobFailure(logger, job!, err));

    const job = trackJob(await openQueue(QUEUE).add("job", {}, { attempts: 2 }));

    await vi.waitFor(() => expect(logError).toHaveBeenCalled());
    expect(logInfo.mock.calls).toEqual([
      [
        { jobId: job.id, queue: QUEUE, attempt: 1 },
        "job interrupted by worker shutdown and will run again",
      ],
    ]);
    expect(logError.mock.calls).toEqual([
      [{ err: error, jobId: job.id, queue: QUEUE, attempt: 2 }, "job failed"],
    ]);
  });

  test("should log any other failure as an error when the job will run again", async ({
    openQueue,
    openWorker,
    trackJob,
  }) => {
    const logger = createLogger("worker");
    const logInfo = vi.spyOn(logger, "info");
    const logError = vi.spyOn(logger, "error");
    const error = new Error("boom");
    const worker = openWorker(QUEUE, vi.fn<Processor>().mockRejectedValueOnce(error));
    worker.on("failed", (job, err) => logJobFailure(logger, job!, err));

    const job = trackJob(await openQueue(QUEUE).add("job", {}, { attempts: 2 }));

    await vi.waitFor(() =>
      expect(logError).toHaveBeenCalledWith(
        { err: error, jobId: job.id, queue: QUEUE, attempt: 1 },
        "job failed",
      ),
    );
    expect(logInfo).not.toHaveBeenCalled();
  });
});
