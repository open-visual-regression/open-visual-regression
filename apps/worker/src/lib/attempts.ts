import type { Job } from "bullmq";

export const isFinalAttempt = (job: Job<unknown>): boolean =>
  // A job that stalls too often fails for good with attempts left.
  Boolean(job.finishedOn) || job.attemptsMade >= (job.opts.attempts ?? 1);
