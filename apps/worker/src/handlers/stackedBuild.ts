import { resolveStackedBuilds } from "@ovr/capture/stackedBuilds";
import { createLogger } from "@ovr/logger";
import type { StackedBuildJobPayload } from "@ovr/queue";

const logger = createLogger("worker");

type StackedBuildJob = { data: StackedBuildJobPayload };

export const run = async (_job: StackedBuildJob): Promise<void> => {
  await resolveStackedBuilds();
};

export const failed = async (_job: StackedBuildJob, error?: Error): Promise<void> => {
  logger.error({ err: error }, "stacked build job failed");
};
