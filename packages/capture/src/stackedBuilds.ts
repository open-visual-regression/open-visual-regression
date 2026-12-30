import { publishStatusEvent } from "@ovr/builds/builds";
import { toCaptureGroups } from "@ovr/builds/lib/captureGroups";
import { chooseParentBuild } from "@ovr/builds/stackedBuilds";
import { dbClient } from "@ovr/db/client";
import type { ParentBuildChoice, UnresolvedStackedBuild } from "@ovr/db/repository/stackedBuilds";
import { createLogger } from "@ovr/logger";
import { enqueueCaptureGroups, enqueueDiffs, enqueueFinalize } from "@ovr/queue/producer";

import {
  snapshotsCreated,
  stackedBuildsResolved,
  stackedBuildWait,
  type StackedBuildOutcome,
} from "./lib/metrics";

const logger = createLogger("capture");

const toOutcome = (choice: ParentBuildChoice): StackedBuildOutcome =>
  "fallbackReason" in choice ? choice.fallbackReason : "compared";

type StoredChoice = { skippedCount: number };

/** Null when the build was already released. */
const storeChoice = async (
  { id: buildId, baseCommitShas }: UnresolvedStackedBuild,
  choice: ParentBuildChoice,
): Promise<StoredChoice | null> => {
  if (!("parentBuildId" in choice)) {
    return (await dbClient.stackedBuilds.markReleasing(buildId, choice))
      ? { skippedCount: 0 }
      : null;
  }

  const parentBuild = await dbClient.builds.findById(choice.parentBuildId);

  return dbClient.transaction(async (tx) => {
    await dbClient.builds.lock(buildId, tx);

    if (!(await dbClient.stackedBuilds.markReleasing(buildId, choice, tx))) {
      return null;
    }

    await dbClient.snapshots.setBaselinesFromBuild({
      buildId,
      sourceBuildId: choice.parentBuildId,
      tx,
    });

    if (parentBuild?.commitSha !== baseCommitShas?.[0]) {
      return { skippedCount: 0 };
    }

    return { skippedCount: await dbClient.snapshots.skipQueuedForParentBuild(buildId, tx) };
  });
};

const releaseBuild = async (buildId: string): Promise<void> => {
  const pending = await dbClient.snapshots.findQueuedForParentBuild(buildId);
  await enqueueCaptureGroups(buildId, toCaptureGroups(pending));
  await dbClient.snapshots.clearQueuedReason(buildId);
  snapshotsCreated.add(pending.length, { status: "queued" });
  await enqueueDiffs(await dbClient.diffs.findPending(buildId));

  if (!(await dbClient.diffs.hasPendingForBuild(buildId))) {
    await enqueueFinalize({ buildId });
  }

  await dbClient.stackedBuilds.markResolved(buildId);
  await publishStatusEvent(buildId);
};

const resolveStackedBuild = async (stackedBuild: UnresolvedStackedBuild): Promise<void> => {
  if (stackedBuild.status === "releasing") {
    await releaseBuild(stackedBuild.id);
    return;
  }

  const choice = await chooseParentBuild(stackedBuild, stackedBuild.baseCommitShas);

  const stored = choice && (await storeChoice(stackedBuild, choice));

  if (!stored) {
    return;
  }

  snapshotsCreated.add(stored.skippedCount, { status: "skipped" });
  const outcome = toOutcome(choice);
  stackedBuildsResolved.add(1, { outcome });
  stackedBuildWait.record((Date.now() - Date.parse(stackedBuild.createdAt)) / 1000, { outcome });
  logger.info(
    { buildId: stackedBuild.id, baseBranch: stackedBuild.baseBranch, ...choice },
    "chose what to compare the build with",
  );
  await releaseBuild(stackedBuild.id);
};

export const resolveStackedBuilds = async (waitMinutes: number): Promise<void> => {
  for (const stackedBuild of await dbClient.stackedBuilds.findUnresolved(waitMinutes)) {
    try {
      await resolveStackedBuild(stackedBuild);
    } catch (error) {
      logger.error(
        { err: error, buildId: stackedBuild.id },
        "failed to resolve what to compare a build with",
      );
    }
  }
};
