import { dehydrate, HydrationBoundary, noop } from "@tanstack/react-query";

import type { SnapshotSort } from "@ovr/api/contracts/snapshots";
import { Typography } from "@ovr/ui/components/typography";

import { SnapshotFilters } from "@/lib/components/snapshot-grid/SnapshotFilters";
import { SnapshotSortControl } from "@/lib/components/snapshot-grid/SnapshotSortControl";
import { SnapshotsSearchField } from "@/lib/components/snapshot-grid/SnapshotsSearchField";
import { SnapshotsSection } from "@/lib/components/snapshot-grid/SnapshotsSection";
import { toProjectOptions } from "@/lib/orpc/project-options";
import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";
import { snapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";
import { parseSnapshotFilters } from "@/lib/utils/snapshotFilters";

import { SnapshotsPageShell } from "../_components/SnapshotsPageShell";

const PROJECT_OPTIONS_LIMIT = 100;

type SnapshotsPageProps = PageProps<"/snapshots">;

export default async function SnapshotsPage(props: SnapshotsPageProps) {
  const rawSearchParams = await props.searchParams;
  const urlFilters = parseSnapshotFilters(rawSearchParams);
  const sort: SnapshotSort = urlFilters.sort === "duration" ? "duration" : "name";
  const filters = { ...urlFilters, statuses: [], sort };
  const { search, browsers, viewports, flags, projectIds, sortDirection } = filters;

  const queryClient = getQueryClient();

  const [projectsResult, browsersResult, viewportsResult, flagsResult] = await Promise.all([
    queryClient.query(
      orpcServer.projects.list.queryOptions({ input: { limit: PROJECT_OPTIONS_LIMIT } }),
    ),
    queryClient.query(orpcServer.snapshots.listBrowsers.queryOptions({ input: {} })),
    queryClient.query(orpcServer.snapshots.listViewports.queryOptions({ input: {} })),
    queryClient.query(orpcServer.snapshots.listFlags.queryOptions({ input: {} })),
    queryClient
      .infiniteQuery(
        orpcServer.snapshots.list.infiniteOptions(snapshotsListInfiniteOptions({}, filters)),
      )
      .catch(noop),
  ]);

  const projectOptions = await toProjectOptions(projectsResult.projects, projectIds);
  const browserOptions = browsersResult.browsers.map((browser) => ({
    value: browser,
    label: browser,
  }));
  const viewportOptions = viewportsResult.viewports.map((viewport) => ({
    value: viewport,
    label: viewport,
  }));
  const flagOptions = flagsResult.flags.map((flag) => ({ value: flag, label: flag }));

  return (
    <SnapshotsPageShell
      heading={
        <Typography variant="h1" as="h1">
          snapshots
        </Typography>
      }
      filters={
        <SnapshotFilters
          browsers={browsers}
          viewports={viewports}
          flags={flags}
          projectIds={projectIds}
          browserOptions={browserOptions}
          viewportOptions={viewportOptions}
          flagOptions={flagOptions}
          projectOptions={projectOptions}
        />
      }
      search={
        <SnapshotsSearchField
          action="/snapshots"
          search={search}
          searchParams={rawSearchParams}
          className="min-w-0 flex-1 lg:w-64 lg:flex-none"
        />
      }
      sort={
        <SnapshotSortControl
          sortOptions={["name", "duration"]}
          defaultSort="name"
          sort={sort}
          sortDirection={sortDirection}
        />
      }
      content={
        <HydrationBoundary state={dehydrate(queryClient)}>
          <SnapshotsSection filters={filters} showProject />
        </HydrationBoundary>
      }
    />
  );
}
