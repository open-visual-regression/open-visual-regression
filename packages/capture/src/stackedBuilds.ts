import { publishStatusEvent } from "@ovr/builds/builds";
import { chooseParentBuild } from "@ovr/builds/stackedBuilds";
import { dbClient } from "@ovr/db/client";
import type { ParentBuildChoice, UnresolvedStackedBuild } from "@ovr/db/repository/stackedBuilds";
import { createLogger } from "@ovr/logger";
import { enqueueDiffs, enqueueFinalize } from "@ovr/queue/producer";

import { stackedBuildsResolved, stackedBuildWait, type StackedBuildOutcome } from "./lib/metrics";

const logger = createLogger("capture");

const toOutcome = (choice: ParentBuildChoice): StackedBuildOutcome =>
  "fallbackReason" in choice ? choice.fallbackReason : "compared";

const storeChoice = (buildId: string, choice: ParentBuildChoice): Promise<boolean> =>
  dbClient.transaction(async (tx) => {
    await dbClient.builds.lock(buildId, tx);

    const released = await dbClient.stackedBuilds.markReleasing(buildId, choice, tx);

    if (released?.parentBuildId) {
      await dbClient.snapshots.setBaselinesFromBuild({
        buildId,
        sourceBuildId: released.parentBuildId,
        tx,
      });
    }

    return released !== null;
  });

const releaseDiffs = async (buildId: string): Promise<void> => {
  await enqueueDiffs(await dbClient.diffs.findPending(buildId));

  if (!(await dbClient.diffs.hasPendingForBuild(buildId))) {
    await enqueueFinalize({ buildId });
  }

  await dbClient.stackedBuilds.markResolved(buildId);
  await publishStatusEvent(buildId);
};

const resolveStackedBuild = async (stackedBuild: UnresolvedStackedBuild): Promise<void> => {
  if (stackedBuild.status === "releasing") {
    await releaseDiffs(stackedBuild.id);
    return;
  }

  const choice = await chooseParentBuild(stackedBuild, stackedBuild.baseCommitShas);

  if (!choice || !(await storeChoice(stackedBuild.id, choice))) {
    return;
  }

  const outcome = toOutcome(choice);
  stackedBuildsResolved.add(1, { outcome });
  stackedBuildWait.record((Date.now() - Date.parse(stackedBuild.createdAt)) / 1000, { outcome });
  logger.info(
    { buildId: stackedBuild.id, baseBranch: stackedBuild.baseBranch, ...choice },
    "chose what to compare the build with",
  );
  await releaseDiffs(stackedBuild.id);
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
