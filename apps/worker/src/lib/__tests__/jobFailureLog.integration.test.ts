import { vi } from "vitest";

import { ShutdownInterruptError } from "@ovr/capture/snapshots";
import { createLogger } from "@ovr/logger";

import { describe, expect, test } from "../../__tests__/fixtures";
import { logJobFailure } from "../jobFailureLog";

const WITH_RETRY_LEFT = { attempts: 2, backoff: 60_000 };

describe("logJobFailure", () => {
  test("should log a shutdown interruption as info when the job will run again", async ({
    failJob,
  }) => {
    const logger = createLogger("worker");
    const logInfo = vi.spyOn(logger, "info");
    const logError = vi.spyOn(logger, "error");
    const error = new ShutdownInterruptError("interrupted");
    const job = await failJob(error, WITH_RETRY_LEFT);

    logJobFailure(logger, job, error);

    expect(logInfo).toHaveBeenCalledWith(
      { jobId: job.id, queue: "snapshot-capture", attempt: 1 },
      "job interrupted by worker shutdown and will run again",
    );
    expect(logError).not.toHaveBeenCalled();
  });

  test("should log a shutdown interruption as an error on the final attempt", async ({
    failJob,
  }) => {
    const logger = createLogger("worker");
    const logError = vi.spyOn(logger, "error");
    const error = new ShutdownInterruptError("interrupted");
    const job = await failJob(error);

    logJobFailure(logger, job, error);

    expect(logError).toHaveBeenCalledWith(
      { err: error, jobId: job.id, queue: "snapshot-capture", attempt: 1 },
      "job failed",
    );
  });

  test("should log any other failure as an error when the job will run again", async ({
    failJob,
  }) => {
    const logger = createLogger("worker");
    const logError = vi.spyOn(logger, "error");
    const error = new Error("boom");
    const job = await failJob(error, WITH_RETRY_LEFT);

    logJobFailure(logger, job, error);

    expect(logError).toHaveBeenCalledWith(
      { err: error, jobId: job.id, queue: "snapshot-capture", attempt: 1 },
      "job failed",
    );
  });
});
