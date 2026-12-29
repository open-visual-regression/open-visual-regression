import { chooseComparison } from "@ovr/builds/comparisons";
import { dbClient } from "@ovr/db/client";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import { createLogger } from "@ovr/logger";

const logger = createLogger("capture");

export const resolveComparison = async (build: NonNullable<BuildDbSchema>): Promise<void> => {
  const comparison = await dbClient.buildComparisons.findByBuild(build.id);
  if (comparison?.status !== "waiting") {
    return;
  }

  const choice = await chooseComparison(build, comparison.baseCommitShas);

  await dbClient.transaction(async (tx) => {
    await dbClient.buildComparisons.resolve(build.id, choice, tx);
    if ("comparisonBuildId" in choice) {
      await dbClient.snapshots.setBaselinesFromBuild({
        buildId: build.id,
        sourceBuildId: choice.comparisonBuildId,
        tx,
      });
    }
  });

  logger.info(
    { buildId: build.id, baseBranch: comparison.baseBranch, ...choice },
    "chose what to compare the build with",
  );
};
