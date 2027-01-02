import { dbClient } from "@ovr/db/client";

import { retryChangedSnapshots } from "../snapshotRetries";
import { describe, expect, test, type Viewport } from "./fixtures";

const seedComparedSnapshots = async (
  buildId: string,
  viewport: Viewport,
  diffPercents: number[],
): Promise<void> => {
  await dbClient.builds.updateProcessingStatus(buildId, "processing");
  const snapshots = await dbClient.snapshots.createMany({
    values: diffPercents.map((_, index) => ({
      buildId,
      ...viewport,
      targetId: `target-${index}`,
      status: "success" as const,
    })),
  });
  await dbClient.diffs.createMany({
    values: diffPercents.map((diffPercent, index) => ({
      snapshotId: snapshots[index]!.id,
      processingStatus: "success" as const,
      diffPercent,
    })),
  });
};

describe("retryChangedSnapshots", () => {
  test("should retry nothing in a build with more changes than the limit", async ({
    featureBuild,
    captureConfiguration,
  }) => {
    await seedComparedSnapshots(featureBuild.id, captureConfiguration, Array<number>(51).fill(1));

    expect(await retryChangedSnapshots(featureBuild.id, 10)).toBe(false);
  });

  test("should retry more than 50 changes in a large build", async ({
    featureBuild,
    captureConfiguration,
  }) => {
    await seedComparedSnapshots(featureBuild.id, captureConfiguration, [
      ...Array<number>(51).fill(1),
      ...Array<number>(459).fill(0),
    ]);

    expect(await retryChangedSnapshots(featureBuild.id, 10)).toBe(true);
  });

  test("should retry nothing in a main build", async ({ mainBuild, captureConfiguration }) => {
    await seedComparedSnapshots(mainBuild.id, captureConfiguration, [1]);

    expect(await retryChangedSnapshots(mainBuild.id, 10)).toBe(false);
  });
});
