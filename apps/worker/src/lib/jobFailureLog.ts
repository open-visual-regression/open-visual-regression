import type { Job } from "bullmq";

import { ShutdownInterruptError } from "@ovr/capture/snapshots";
import type { createLogger } from "@ovr/logger";

import { isFinalAttempt } from "./attempts";

type Logger = ReturnType<typeof createLogger>;

export const logJobFailure = (logger: Logger, job: Job<unknown>, error: Error): void => {
  const details = { jobId: job.id, queue: job.queueName, attempt: job.attemptsMade };

  if (error instanceof ShutdownInterruptError && !isFinalAttempt(job)) {
    logger.info(details, "job interrupted by worker shutdown and will run again");
    return;
  }

  logger.error({ err: error, ...details }, "job failed");
};
