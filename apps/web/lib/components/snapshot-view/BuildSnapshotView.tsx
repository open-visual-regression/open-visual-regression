import { notFound } from "next/navigation";

import { canReview } from "@/lib/auth/roles";
import { getCachedSession } from "@/lib/auth/session";
import { serverClient } from "@/lib/router";
import { serverError } from "@/lib/utils/errors";
import { type SnapshotFilters } from "@/lib/utils/snapshotFilters";

import { getSnapshotAndBuild } from "./getSnapshotAndBuild";
import { BuildSnapshotActionsRow } from "./snapshot-actions/BuildSnapshotActionsRow";
import { SnapshotComparisonSection } from "./snapshot-comparison-section/SnapshotComparisonSection";
import { BuildSnapshotHeader } from "./snapshot-header/BuildSnapshotHeader";
import { SnapshotLayout } from "./snapshot-layout/SnapshotLayout";
import { BuildSnapshotSidebarContent } from "./snapshot-sidebar/BuildSnapshotSidebarContent";

type BuildSnapshotViewProps = {
  snapshotId: string;
  buildId: string;
  filters: SnapshotFilters;
  backPath: string;
  snapshotsPath: string;
};

export const BuildSnapshotView = async ({
  snapshotId,
  buildId,
  filters,
  backPath,
  snapshotsPath,
}: BuildSnapshotViewProps) => {
  const [
    session,
    { snapshot, build, storybookHref },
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
      <BuildSnapshotHeader snapshot={snapshot} build={build} storybookHref={storybookHref} />
      <SnapshotComparisonSection snapshot={snapshot} diff={diff} baseline={baseline} />
    </SnapshotLayout>
  );
};
