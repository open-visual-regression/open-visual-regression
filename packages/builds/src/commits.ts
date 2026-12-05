import { dbClient } from "@ovr/db/client";
import { createLogger } from "@ovr/logger";
import { QueueUnavailableError } from "@ovr/queue";
import { enqueuePublishCommitStatus } from "@ovr/queue/producer";

import type { Result } from "./types";

const logger = createLogger("builds");

type FinalizeCommitInput = {
  organizationId: string;
  commitSha: string;
};

export const finalizeCommit = async (
  commit: FinalizeCommitInput,
): Promise<Result<{ buildCount: number; repositoryCount: number }, "QUEUE_UNAVAILABLE">> => {
  await dbClient.commitFinalizations.finalize(commit);

  try {
    await enqueuePublishCommitStatus(commit);
  } catch (error) {
    logger.error(
      { err: error, commitSha: commit.commitSha },
      "failed to enqueue the commit status publish",
    );

    if (error instanceof QueueUnavailableError) {
      return { status: "error", error: "QUEUE_UNAVAILABLE" };
    }

    throw error;
  }

  const builds = (await dbClient.builds.findLatestForCommit(commit)).filter(
    (build) => build.combinedStatusCheck,
  );
  const repositories = new Set(
    builds.flatMap(({ integration }) =>
      integration?.statusChecksEnabled
        ? [`${integration.provider}:${integration.repoIdentifier}`]
        : [],
    ),
  );
  return { status: "ok", data: { buildCount: builds.length, repositoryCount: repositories.size } };
};
