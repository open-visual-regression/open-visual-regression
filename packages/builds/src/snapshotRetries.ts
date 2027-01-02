import { dbClient } from "@ovr/db/client";
import { createLogger } from "@ovr/logger";
import { enqueueSnapshotRetryGroups } from "@ovr/queue/producer";

import { toCaptureGroups } from "./lib/captureGroups";

const logger = createLogger("builds");

// A percentage alone would rule out retries in a small build.
const ALWAYS_RETRIED = 50;

const isMainBuild = async (buildId: string): Promise<boolean> => {
  const build = await dbClient.builds.findById(buildId);
  const project = build && (await dbClient.projects.findById(build.projectId));
  return build?.branch === project?.gitMainBranch;
};

/**
 * Queues a retry of the build's changed snapshots, and returns whether the build has to wait for
 * them. A build with more changes than the limit changed on purpose, so none of them are retried.
 */
export const retryChangedSnapshots = async (
  buildId: string,
  maxPercent: number,
): Promise<boolean> => {
  if (maxPercent === 0 || (await isMainBuild(buildId))) {
    return false;
  }

  const [changedIds, snapshotCount] = await Promise.all([
    dbClient.diffs.findChangedSnapshotIds(buildId),
    dbClient.snapshots.countToCapture(buildId),
  ]);
  const limit = Math.max(ALWAYS_RETRIED, (maxPercent / 100) * snapshotCount);

  if (changedIds.length > limit) {
    logger.info({ buildId, changed: changedIds.length, limit }, "too many changes to retry");
  } else {
    await dbClient.snapshotRetries.createMany({
      values: changedIds.map((snapshotId) => ({ snapshotId })),
    });
  }

  const unresolved = await dbClient.snapshotRetries.findUnresolvedByBuild(buildId);

  if (unresolved.length === 0) {
    return false;
  }

  await enqueueSnapshotRetryGroups(
    buildId,
    toCaptureGroups(unresolved).map(({ snapshotIds: retryIds, ...page }) => ({
      ...page,
      retryIds,
    })),
  );
  logger.info({ buildId, snapshots: unresolved.length }, "queued retries");
  return true;
};
