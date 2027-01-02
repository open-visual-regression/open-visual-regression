import { dehydrate, HydrationBoundary, noop } from "@tanstack/react-query";

import { Typography } from "@ovr/ui/components/typography";

import { requireSession } from "@/lib/auth/session";
import { BuildsFilters } from "@/lib/components/builds-section/BuildsFilters";
import { BuildsSearchField } from "@/lib/components/builds-section/BuildsSearchField";
import { parseBuildsSearchParams } from "@/lib/components/builds-section/buildsSearchParams";
import { BuildsSection } from "@/lib/components/builds-section/BuildsSection";
import { formatCommitSha } from "@/lib/components/builds-section/formatCommitSha";
import { getBuildStatusLabel } from "@/lib/components/BuildStatus";
import { buildsListInfiniteOptions } from "@/lib/orpc/builds-query";
import { toProjectOptions } from "@/lib/orpc/project-options";
import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";

import { BuildsPageShell } from "./_components/BuildsPageShell";

const PROJECT_OPTIONS_LIMIT = 100;

type BuildsPageProps = PageProps<"/builds">;

export default async function BuildsPage(props: BuildsPageProps) {
  const rawSearchParams = await props.searchParams;
  const { search, projectIds, statuses, branches, authors, commitShas } =
    parseBuildsSearchParams(rawSearchParams);

  await requireSession();

  const queryClient = getQueryClient();

  const [projectsResult, statusesResult, branchesResult, authorsResult, commitShasResult] =
    await Promise.all([
      queryClient.query(
        orpcServer.projects.list.queryOptions({ input: { limit: PROJECT_OPTIONS_LIMIT } }),
      ),
      queryClient.query(orpcServer.builds.listStatuses.queryOptions({ input: {} })),
      queryClient.query(
        orpcServer.builds.listBranches.queryOptions({ input: { search: undefined } }),
      ),
      queryClient.query(
        orpcServer.builds.listAuthors.queryOptions({ input: { search: undefined } }),
      ),
      queryClient.query(
        orpcServer.builds.listCommitShas.queryOptions({ input: { search: undefined } }),
      ),
      queryClient
        .infiniteQuery(
          orpcServer.builds.list.infiniteOptions(
            buildsListInfiniteOptions({
              projectIds,
              search,
              statuses,
              branches,
              authors,
              commitShas,
            }),
          ),
        )
        .catch(noop),
    ]);

  const projectOptions = await toProjectOptions(projectsResult.projects, projectIds);
  const statusOptions = statusesResult.statuses.map((status) => ({
    value: status,
    label: getBuildStatusLabel(status),
  }));
  const branchOptions = branchesResult.branches.map((branch) => ({
    value: branch,
    label: branch,
  }));
  const authorOptions = authorsResult.authors.map((author) => ({
    value: author,
    label: author,
  }));
  const commitShaOptions = commitShasResult.commitShas.map((commitSha) => ({
    value: commitSha,
    label: formatCommitSha(commitSha),
  }));

  return (
    <BuildsPageShell
      heading={
        <Typography variant="h1" as="h1">
          builds
        </Typography>
      }
      filters={
        <BuildsFilters
          projectIds={projectIds}
          statuses={statuses}
          branches={branches}
          authors={authors}
          commitShas={commitShas}
          statusOptions={statusOptions}
          branchOptions={branchOptions}
          authorOptions={authorOptions}
          commitShaOptions={commitShaOptions}
          projectOptions={projectOptions}
        />
      }
      search={
        <BuildsSearchField
          search={search}
          searchParams={rawSearchParams}
          className="min-w-0 flex-1 lg:w-64 lg:flex-none"
        />
      }
      content={
        <HydrationBoundary state={dehydrate(queryClient)}>
          <BuildsSection
            projectIds={projectIds}
            search={search}
            statuses={statuses}
            branches={branches}
            authors={authors}
            commitShas={commitShas}
          />
        </HydrationBoundary>
      }
    />
  );
}
