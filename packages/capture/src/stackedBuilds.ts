import { chooseComparedBuild } from "@ovr/builds/stackedBuilds";
import { dbClient } from "@ovr/db/client";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import type { ComparedBuildChoice } from "@ovr/db/repository/stackedBuilds";
import { createLogger } from "@ovr/logger";

import { stackedBuildsResolved, type StackedBuildOutcome } from "./lib/metrics";

const logger = createLogger("capture");

const toOutcome = (choice: ComparedBuildChoice): StackedBuildOutcome =>
  "fallbackReason" in choice ? choice.fallbackReason : "compared";

export const resolveStackedBuild = async (build: NonNullable<BuildDbSchema>): Promise<void> => {
  const stackedBuild = await dbClient.stackedBuilds.findByBuild(build.id);

  if (stackedBuild?.status !== "waiting") {
    return;
  }

  const choice = await chooseComparedBuild(build, stackedBuild.baseCommitShas);

  await dbClient.transaction(async (tx) => {
    await dbClient.stackedBuilds.resolve(build.id, choice, tx);

    if ("comparedBuildId" in choice) {
      await dbClient.snapshots.setBaselinesFromBuild({
        buildId: build.id,
        sourceBuildId: choice.comparedBuildId,
        tx,
      });
    }
  });

  stackedBuildsResolved.add(1, { outcome: toOutcome(choice) });
  logger.info(
    { buildId: build.id, baseBranch: stackedBuild.baseBranch, ...choice },
    "chose what to compare the build with",
  );
};
