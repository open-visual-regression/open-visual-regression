import { z } from "zod";

import { resolveStackedBuilds } from "@ovr/capture/stackedBuilds";
import { createLogger } from "@ovr/logger";
import type { StackedBuildJobPayload } from "@ovr/queue";

const logger = createLogger("worker");

const PARENT_BUILD_WAIT_MINUTES = z.coerce
  .number()
  .nonnegative()
  .catch(5)
  .parse(process.env.OVR_PARENT_BUILD_WAIT_MINUTES || undefined);

type StackedBuildJob = { data: StackedBuildJobPayload };

export const run = async (_job: StackedBuildJob): Promise<void> => {
  await resolveStackedBuilds(PARENT_BUILD_WAIT_MINUTES);
};

export const failed = async (_job: StackedBuildJob, error?: Error): Promise<void> => {
  logger.error({ err: error }, "stacked build job failed");
};
