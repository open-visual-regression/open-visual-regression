import { notFound } from "next/navigation";

import { canReview } from "@/lib/auth/roles";
import { getCachedSession } from "@/lib/auth/session";
import { serverClient } from "@/lib/router";
import { serverError } from "@/lib/utils/errors";
import { type SnapshotFilters } from "@/lib/utils/snapshotFilters";
import { getStorybookStoryPath, hasHostedStorybook } from "@/lib/utils/storage";

import { BuildSnapshotActionsRow } from "./snapshot-actions/BuildSnapshotActionsRow";
import { SnapshotComparisonSection } from "./snapshot-comparison-section/SnapshotComparisonSection";
import { BuildSnapshotHeader } from "./snapshot-header/BuildSnapshotHeader";
import { SnapshotLayout } from "./snapshot-layout/SnapshotLayout";
import { BuildSnapshotSidebarContent } from "./snapshot-sidebar/BuildSnapshotSidebarContent";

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

type BuildSnapshotViewProps = {
  snapshotId: string;
  buildId?: string;
  filters: SnapshotFilters;
  backPath: string;
  snapshotsPath: string;
  showProject?: boolean;
};

export const BuildSnapshotView = async ({
  snapshotId,
  buildId,
  filters,
  backPath,
  snapshotsPath,
  showProject,
}: BuildSnapshotViewProps) => {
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
  const hasVoted = reviewsResult.reviews.some((review) => review.reviewerId === session?.user.id);

  const storybookHref = hasHostedStorybook(build)
    ? getStorybookStoryPath(build, baselineBuildId, snapshot.targetId)
    : null;

  return (
    <SnapshotLayout
      actions={
        <BuildSnapshotActionsRow
          snapshot={snapshot}
          diff={diff}
          latestBuildId={build.latestBuildId}
          canReview={canReview(session?.user.role)}
          hasVoted={hasVoted}
          backPath={backPath}
          snapshotsPath={snapshotsPath}
          adjacent={adjacentResult}
          filters={filters}
        />
      }
      sidebar={
        <BuildSnapshotSidebarContent
          projectId={snapshot.project.id}
          snapshot={snapshot}
          diffId={diff?.id ?? null}
          reviews={reviewsResult}
        />
      }
    >
      <BuildSnapshotHeader
        snapshot={snapshot}
        build={build}
        storybookHref={storybookHref}
        showProject={showProject}
      />
      <SnapshotComparisonSection snapshot={snapshot} diff={diff} baseline={baseline} />
    </SnapshotLayout>
  );
};
