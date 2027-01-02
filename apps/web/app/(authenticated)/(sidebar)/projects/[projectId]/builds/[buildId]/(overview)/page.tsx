import { dehydrate, HydrationBoundary, noop } from "@tanstack/react-query";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { canReview } from "@/lib/auth/roles";
import { requireSession } from "@/lib/auth/session";
import { SnapshotFilters } from "@/lib/components/snapshot-grid/SnapshotFilters";
import { SnapshotSortControl } from "@/lib/components/snapshot-grid/SnapshotSortControl";
import { SnapshotsSearchField } from "@/lib/components/snapshot-grid/SnapshotsSearchField";
import { SnapshotsSection } from "@/lib/components/snapshot-grid/SnapshotsSection";
import { getSnapshotStatusLabel } from "@/lib/components/SnapshotStatusBadge";
import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";
import { snapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";
import { serverClient } from "@/lib/router";
import { serverError } from "@/lib/utils/errors";
import { parseSnapshotFilters } from "@/lib/utils/snapshotFilters";
import { getStorybookPath, hasHostedStorybook } from "@/lib/utils/storage";

import { BuildHeader } from "../_components/build-header/BuildHeader";
import { BuildPageShell } from "../_components/BuildPageShell";

type BuildPageProps = PageProps<"/projects/[projectId]/builds/[buildId]">;

export default async function BuildPage({ params, searchParams }: BuildPageProps) {
  const { projectId, buildId } = await params;
  const rawSearchParams = await searchParams;
  const filters = parseSnapshotFilters(rawSearchParams);
  const { search, statuses, browsers, viewports, flags, sort, sortDirection } = filters;

  await connection();
  const session = await requireSession();

  const queryClient = getQueryClient();

  const [
    [error, buildResult],
    [countsError, snapshotCounts],
    [statusesError, statusesResult],
    [browsersError, browsersResult],
    [viewportsError, viewportsResult],
    [flagsError, flagsResult],
    [, baselineBuildResult],
  ] = await Promise.all([
    serverClient.builds.getOne({ buildId }),
    serverClient.snapshots.getCounts({ buildId }),
    serverClient.snapshots.listStatuses({ buildId }),
    serverClient.snapshots.listBrowsers({ buildId }),
    serverClient.snapshots.listViewports({ buildId }),
    serverClient.snapshots.listFlags({ buildId }),
    serverClient.projects.getBaselineBuild({ projectId }),
    queryClient
      .infiniteQuery(
        orpcServer.snapshots.list.infiniteOptions(
          snapshotsListInfiniteOptions({ buildId }, filters),
        ),
      )
      .catch(noop),
  ]);

  if (
    error?.code === "NOT_FOUND" ||
    countsError?.code === "NOT_FOUND" ||
    statusesError?.code === "NOT_FOUND" ||
    browsersError?.code === "NOT_FOUND" ||
    viewportsError?.code === "NOT_FOUND" ||
    flagsError?.code === "NOT_FOUND"
  ) {
    notFound();
  }

  if (error || countsError || statusesError || browsersError || viewportsError || flagsError) {
    serverError(
      error || countsError || statusesError || browsersError || viewportsError || flagsError,
    );
  }

  const statusOptions = statusesResult.statuses.map((status) => ({
    value: status,
    label: getSnapshotStatusLabel(status),
  }));
  const browserOptions = browsersResult.browsers.map((browser) => ({
    value: browser,
    label: browser,
  }));
  const viewportOptions = viewportsResult.viewports.map((viewport) => ({
    value: viewport,
    label: viewport,
  }));

  const flagOptions = flagsResult.flags.map((flag) => ({ value: flag, label: flag }));

  const { build } = buildResult;
  // A failed baseline lookup only means the link falls back to this build's own Storybook.
  const baselineBuildId = baselineBuildResult?.build?.id ?? null;
  const storybookHref = hasHostedStorybook(build) ? getStorybookPath(build, baselineBuildId) : null;

  return (
    <BuildPageShell
      header={
        <BuildHeader
          build={build}
          snapshotCounts={snapshotCounts}
          storybookHref={storybookHref}
          canReview={canReview(session.user.role)}
        />
      }
      filters={
        <SnapshotFilters
          statuses={statuses}
          browsers={browsers}
          viewports={viewports}
          flags={flags}
          statusOptions={statusOptions}
          browserOptions={browserOptions}
          viewportOptions={viewportOptions}
          flagOptions={flagOptions}
        />
      }
      search={
        <SnapshotsSearchField
          action={`/projects/${projectId}/builds/${buildId}`}
          search={search}
          searchParams={rawSearchParams}
          className="min-w-0 flex-1 lg:w-64 lg:flex-none"
        />
      }
      sort={<SnapshotSortControl sort={sort} sortDirection={sortDirection} />}
      grid={
        <HydrationBoundary state={dehydrate(queryClient)}>
          <SnapshotsSection buildId={buildId} filters={filters} />
        </HydrationBoundary>
      }
    />
  );
}
