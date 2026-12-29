import { notFound } from "next/navigation";

import { serverClient } from "@/lib/router";
import { serverError } from "@/lib/utils/errors";
import { getStorybookStoryPath, hasHostedStorybook } from "@/lib/utils/storage";

export const getSnapshotAndBuild = async (snapshotId: string) => {
  const [snapshotError, snapshotResult] = await serverClient.snapshots.getOne({ snapshotId });

  if (snapshotError?.code === "NOT_FOUND") {
    notFound();
  }

  if (snapshotError) {
    serverError(snapshotError);
  }

  const { snapshot } = snapshotResult;
  const [[buildError, buildResult], [, baselineBuildResult]] = await Promise.all([
    serverClient.builds.getOne({ buildId: snapshot.buildId }),
    serverClient.projects.getBaselineBuild({ projectId: snapshot.project.id }),
  ]);

  if (buildError?.code === "NOT_FOUND") {
    notFound();
  }

  if (buildError) {
    serverError(buildError);
  }

  const { build } = buildResult;
  const storybookHref = hasHostedStorybook(build)
    ? getStorybookStoryPath(build, baselineBuildResult?.build?.id ?? null, snapshot.targetId)
    : null;

  return { snapshot, build, storybookHref };
};
