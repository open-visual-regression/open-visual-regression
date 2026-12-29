import { chooseComparedBuild } from "@ovr/builds/stackedBuilds";
import { dbClient } from "@ovr/db/client";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import { createLogger } from "@ovr/logger";

const logger = createLogger("capture");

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

  logger.info(
    { buildId: build.id, baseBranch: stackedBuild.baseBranch, ...choice },
    "chose what to compare the build with",
  );
};
