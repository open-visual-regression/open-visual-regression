import { notFound } from "next/navigation";

import { canReview } from "@/lib/auth/roles";
import { getCachedSession } from "@/lib/auth/session";
import { serverClient } from "@/lib/router";
import { serverError } from "@/lib/utils/errors";
import { type SnapshotFilters } from "@/lib/utils/snapshotFilters";
import { getStorybookStoryPath, hasHostedStorybook } from "@/lib/utils/storage";

import { SnapshotComparisonSection } from "./snapshot-comparison-section/SnapshotComparisonSection";
import { SnapshotHeader } from "./snapshot-header/SnapshotHeader";
import { SnapshotLayout } from "./snapshot-layout/SnapshotLayout";
import { SnapshotSidebarContent } from "./snapshot-sidebar/SnapshotSidebarContent";

const getSnapshotAndBuild = async (snapshotId: string) => {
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

  return {
    snapshot,
    build: buildResult.build,
    baselineBuildId: baselineBuildResult?.build?.id ?? null,
  };
};

type SnapshotViewProps = {
  snapshotId: string;
  buildId?: string;
  filters: SnapshotFilters;
  backPath: string;
  snapshotsPath: string;
  showProject?: boolean;
};

export const SnapshotView = async ({
  snapshotId,
  buildId,
  filters,
  backPath,
  snapshotsPath,
  showProject,
}: SnapshotViewProps) => {
  const [
    session,
    { snapshot, build, baselineBuildId },
    [diffError, diffResult],
    [baselineError, baselineResult],
    [adjacentError, adjacentResult],
    [reviewsError, reviewsResult],
  ] = await Promise.all([
    getCachedSession(),
    getSnapshotAndBuild(snapshotId),
    serverClient.diffs.getOne({ snapshotId }),
    serverClient.snapshots.getBaseline({ snapshotId }),
    serverClient.snapshots.getAdjacent({ snapshotId, buildId, ...filters }),
    serverClient.diffs.listReviews({ snapshotId }),
  ]);

  if (
    diffError?.code === "NOT_FOUND" ||
    baselineError?.code === "NOT_FOUND" ||
    adjacentError?.code === "NOT_FOUND" ||
    reviewsError?.code === "NOT_FOUND"
  ) {
    notFound();
  }

  if (diffError || baselineError || adjacentError || reviewsError) {
    serverError(diffError || baselineError || adjacentError || reviewsError);
  }

  const { diff } = diffResult;
  const { baseline } = baselineResult;
  const { prevSnapshotId, nextSnapshotId, position, total } = adjacentResult;

  const hasVoted = reviewsResult.reviews.some((review) => review.reviewerId === session?.user.id);

  const storybookHref = hasHostedStorybook(build)
    ? getStorybookStoryPath(build, baselineBuildId, snapshot.targetId)
    : null;

  return (
    <SnapshotLayout
      snapshot={snapshot}
      diff={diff}
      backPath={backPath}
      snapshotsPath={snapshotsPath}
      latestBuildId={build.latestBuildId}
      prevSnapshotId={prevSnapshotId}
      nextSnapshotId={nextSnapshotId}
      position={position}
      total={total}
      filters={filters}
      canReview={canReview(session?.user.role)}
      hasVoted={hasVoted}
      sidebar={
        <SnapshotSidebarContent
          projectId={snapshot.project.id}
          snapshot={snapshot}
          diffId={diff?.id ?? null}
          reviews={reviewsResult}
        />
      }
    >
      <SnapshotHeader
        snapshot={snapshot}
        build={build}
        storybookHref={storybookHref}
        showProject={showProject}
      />
      <SnapshotComparisonSection snapshot={snapshot} diff={diff} baseline={baseline} />
    </SnapshotLayout>
  );
};
