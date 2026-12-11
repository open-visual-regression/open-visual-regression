import { notFound } from "next/navigation";

import { canReview } from "@/lib/auth/roles";
import { getCachedSession } from "@/lib/auth/session";
import { serverClient } from "@/lib/router";
import { serverError } from "@/lib/utils/errors";
import { parseSnapshotFilters } from "@/lib/utils/snapshotFilters";
import { getStorybookStoryPath, hasHostedStorybook } from "@/lib/utils/storage";

import { ComparisonControls } from "./_components/snapshot-comparison-section/comparison-view/ComparisonControls";
import { SnapshotComparisonSection } from "./_components/snapshot-comparison-section/SnapshotComparisonSection";
import { SnapshotHeader } from "./_components/snapshot-header/SnapshotHeader";
import { SnapshotLayout } from "./_components/snapshot-layout/SnapshotLayout";
import { diffImagesOf, hasDiffImages } from "./_components/snapshot-pane/diffImages";
import { SnapshotSidebarContent } from "./_components/snapshot-sidebar/SnapshotSidebarContent";

type SnapshotPageProps = PageProps<"/projects/[projectId]/builds/[buildId]/snapshots/[snapshotId]">;

export default async function SnapshotPage(props: SnapshotPageProps) {
  const { projectId, buildId, snapshotId } = await props.params;
  const filters = parseSnapshotFilters(await props.searchParams);
  const { search, statuses, browsers, viewports, flags } = filters;

  const [
    session,
    [buildError, buildResult],
    [snapshotError, snapshotResult],
    [diffError, diffResult],
    [baselineError, baselineResult],
    [adjacentError, adjacentResult],
    [reviewsError, reviewsResult],
    [, baselineBuildResult],
  ] = await Promise.all([
    getCachedSession(),
    serverClient.builds.getOne({ buildId }),
    serverClient.snapshots.getOne({ snapshotId }),
    serverClient.diffs.getOne({ snapshotId }),
    serverClient.snapshots.getBaseline({ snapshotId }),
    serverClient.snapshots.getAdjacent({
      snapshotId,
      statuses,
      browsers,
      viewports,
      flags,
      search,
    }),
    serverClient.diffs.listReviews({ snapshotId }),
    serverClient.projects.getBaselineBuild({ projectId }),
  ]);

  if (
    buildError?.code === "NOT_FOUND" ||
    snapshotError?.code === "NOT_FOUND" ||
    diffError?.code === "NOT_FOUND" ||
    baselineError?.code === "NOT_FOUND" ||
    adjacentError?.code === "NOT_FOUND" ||
    reviewsError?.code === "NOT_FOUND"
  ) {
    notFound();
  }

  if (buildError || snapshotError || diffError || baselineError || adjacentError || reviewsError) {
    serverError(
      buildError || snapshotError || diffError || baselineError || adjacentError || reviewsError,
    );
  }

  const { build } = buildResult;
  const { snapshot } = snapshotResult;
  const { diff } = diffResult;
  const { baseline } = baselineResult;
  const { prevSnapshotId, nextSnapshotId, position, total } = adjacentResult;

  const hasVoted = reviewsResult.reviews.some((review) => review.reviewerId === session?.user.id);

  const storybookHref = hasHostedStorybook(build)
    ? getStorybookStoryPath(build, baselineBuildResult?.build?.id ?? null, snapshot.targetId)
    : null;

  return (
    <SnapshotLayout
      snapshot={snapshot}
      diff={diff}
      projectId={projectId}
      buildId={buildId}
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
          projectId={projectId}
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
        controls={
          baseline ? <ComparisonControls hasDiff={hasDiffImages(diffImagesOf(diff))} /> : null
        }
      />
      <SnapshotComparisonSection snapshot={snapshot} diff={diff} baseline={baseline} />
    </SnapshotLayout>
  );
}
