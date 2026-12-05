import { publishCommitStatus } from "@ovr/git-status/publishCommitStatus";
import { createLogger } from "@ovr/logger";
import type { GitCommitStatusPublishJobPayload } from "@ovr/queue";

const logger = createLogger("worker");

type PublishCommitStatusJob = { data: GitCommitStatusPublishJobPayload };

export const run = async (job: PublishCommitStatusJob): Promise<void> => {
  await publishCommitStatus(job.data);
};

export const failed = async (job: PublishCommitStatusJob, error?: Error): Promise<void> => {
  logger.error(
    { err: error, commitSha: job.data.commitSha },
    "combined git status publish permanently failed",
  );
};
