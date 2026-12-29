import { noop, type QueryClient } from "@tanstack/react-query";

import { formatCommitSha } from "@/lib/components/builds-section/formatCommitSha";
import { type orpc } from "@/lib/orpc/client";

type BreadcrumbResource = "project" | "commit" | "build" | "snapshot";

type BreadcrumbTrailItem = {
  segment: string;
  label: string;
  href?: string;
  resource?: BreadcrumbResource;
};

type BreadcrumbQueryUtils = Pick<typeof orpc, "projects" | "builds" | "snapshots">;

const SEGMENT_RESOURCES: Record<string, BreadcrumbResource> = {
  "projects/*": "project",
  "projects/*/builds/*": "build",
  "projects/*/builds/*/snapshots/*": "snapshot",
  "snapshots/*": "snapshot",
};

const SEGMENT_FILTERS = new Set<string>(["projects/*/builds", "projects/*/builds/*/snapshots"]);

const LITERAL_SEGMENTS = new Set(["projects", "builds", "snapshots", "new"]);

const humanize = (segment: string) => segment.replace(/-/g, " ");

const toPathSegments = (path: string): string[] =>
  new URL(path, "http://localhost").pathname.split("/").filter(Boolean).map(decodeURIComponent);

const getBreadcrumbTrail = (segments: string[]): BreadcrumbTrailItem[] => {
  if (segments.length === 0) {
    return [{ segment: "", label: "overview" }];
  }

  const entries = segments
    .map((segment, index) => {
      const pattern = segments
        .slice(0, index + 1)
        .map((value) => (LITERAL_SEGMENTS.has(value) ? value : "*"))
        .join("/");

      return SEGMENT_FILTERS.has(pattern)
        ? null
        : { index, segment, resource: SEGMENT_RESOURCES[pattern] };
    })
    .filter((entry) => entry !== null);

  return entries.flatMap(({ index, segment, resource }, position) => {
    const item = {
      segment,
      label: resource ? segment : humanize(segment),
      href:
        position === entries.length - 1 ? undefined : `/${segments.slice(0, index + 1).join("/")}`,
      resource,
    };

    // A build sits under its commit, so the trail leads back to every build for that commit,
    // which is where the combined commit status check links to.
    return resource === "build"
      ? [{ segment, label: "commit", resource: "commit" as const }, item]
      : [item];
  });
};

// Resources whose crumb links somewhere only known once the resource has loaded.
const getBreadcrumbResourceHref = (resource: BreadcrumbResource, value: string) =>
  resource === "commit" ? `/commits/${encodeURIComponent(value)}` : undefined;

const formatBreadcrumbResourceLabel = (resource: BreadcrumbResource, value: string) =>
  resource === "commit" ? formatCommitSha(value) : value;

type ProjectResult = { project: { name: string } };

type CommitResult = { build: { commitSha: string } };

type BuildResult = { build: { id: string; name: string | null } };

type SnapshotResult = { snapshot: { targetTitle: string; targetName: string } };

const BREADCRUMB_QUERIES = {
  project: (utils: BreadcrumbQueryUtils, projectId: string) => ({
    ...utils.projects.getOne.queryOptions({ input: { projectId } }),
    select: (result: ProjectResult) => result.project.name,
    retry: false,
  }),
  commit: (utils: BreadcrumbQueryUtils, buildId: string) => ({
    ...utils.builds.getOne.queryOptions({ input: { buildId } }),
    select: (result: CommitResult) => result.build.commitSha,
    retry: false,
  }),
  build: (utils: BreadcrumbQueryUtils, buildId: string) => ({
    ...utils.builds.getOne.queryOptions({ input: { buildId } }),
    select: (result: BuildResult) => result.build.name ?? result.build.id,
    retry: false,
  }),
  snapshot: (utils: BreadcrumbQueryUtils, snapshotId: string) => ({
    ...utils.snapshots.getOne.queryOptions({ input: { snapshotId } }),
    select: (result: SnapshotResult) =>
      `${result.snapshot.targetTitle} ${result.snapshot.targetName}`,
    retry: false,
  }),
};

const getBreadcrumbQueryOptions = (
  utils: BreadcrumbQueryUtils,
  segment: string,
  resource: BreadcrumbResource,
) => BREADCRUMB_QUERIES[resource](utils, segment);

const prefetchBreadcrumbQuery = (
  queryClient: QueryClient,
  utils: BreadcrumbQueryUtils,
  segment: string,
  resource: BreadcrumbResource,
) => {
  switch (resource) {
    case "project":
      return queryClient.query(BREADCRUMB_QUERIES.project(utils, segment)).catch(noop);
    case "commit":
      return queryClient.query(BREADCRUMB_QUERIES.commit(utils, segment)).catch(noop);
    case "build":
      return queryClient.query(BREADCRUMB_QUERIES.build(utils, segment)).catch(noop);
    case "snapshot":
      return queryClient.query(BREADCRUMB_QUERIES.snapshot(utils, segment)).catch(noop);
  }
};

export {
  formatBreadcrumbResourceLabel,
  getBreadcrumbQueryOptions,
  getBreadcrumbResourceHref,
  getBreadcrumbTrail,
  prefetchBreadcrumbQuery,
  toPathSegments,
};
export type { BreadcrumbQueryUtils, BreadcrumbResource, BreadcrumbTrailItem };
