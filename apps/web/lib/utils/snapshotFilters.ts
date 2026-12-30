import { z } from "zod";

import { snapshotDisplayStatusSchema, type SnapshotDisplayStatus } from "@ovr/api/contracts/builds";
import {
  snapshotFlagSchema,
  snapshotSortDirectionSchema,
  snapshotSortSchema,
  type SnapshotFlag,
  type SnapshotSort,
  type SnapshotSortDirection,
} from "@ovr/api/contracts/snapshots";

export type SnapshotFiltersSearchParams = Record<string, string | string[] | undefined>;

export type SnapshotFilters = {
  search?: string;
  statuses: SnapshotDisplayStatus[];
  browsers: string[];
  viewports: string[];
  flags: SnapshotFlag[];
  projectIds?: string[];
  sort?: SnapshotSort;
  sortDirection?: SnapshotSortDirection;
};

const toArray = (value: string | string[] | undefined) => {
  if (value === undefined) {
    return undefined;
  }

  return Array.isArray(value) ? value : [value];
};

const searchParamsSchema = z.object({
  search: z
    .string()
    .optional()
    .catch(undefined)
    .transform((value) => value || undefined),
  status: z.preprocess(toArray, z.array(snapshotDisplayStatusSchema)).optional().catch(undefined),
  browser: z.preprocess(toArray, z.array(z.string())).optional().catch(undefined),
  viewport: z.preprocess(toArray, z.array(z.string())).optional().catch(undefined),
  flag: z.preprocess(toArray, z.array(snapshotFlagSchema)).optional().catch(undefined),
  project: z.preprocess(toArray, z.array(z.uuidv7())).optional().catch(undefined),
  sort: snapshotSortSchema.optional().catch(undefined),
  sortDirection: snapshotSortDirectionSchema.optional().catch(undefined),
});

export const parseSnapshotFilters = (
  searchParams: SnapshotFiltersSearchParams,
): SnapshotFilters => {
  const {
    search,
    status = [],
    browser = [],
    viewport = [],
    flag = [],
    project = [],
    sort,
    sortDirection,
  } = searchParamsSchema.parse(searchParams);

  return {
    search,
    statuses: status,
    browsers: browser,
    viewports: viewport,
    flags: flag,
    projectIds: project,
    sort,
    sortDirection,
  };
};

export const parseAllSnapshotsFilters = (
  searchParams: SnapshotFiltersSearchParams,
): SnapshotFilters => {
  const filters = parseSnapshotFilters(searchParams);

  return {
    ...filters,
    statuses: [],
    sort: filters.sort === "duration" ? "duration" : "name",
  };
};

export const withSnapshotFilters = (path: string, filters?: SnapshotFilters): string => {
  if (!filters) {
    return path;
  }

  const params = new URLSearchParams();

  if (filters.search) {
    params.set("search", filters.search);
  }
  filters.statuses.forEach((status) => params.append("status", status));
  filters.browsers.forEach((browser) => params.append("browser", browser));
  filters.viewports.forEach((viewport) => params.append("viewport", viewport));
  filters.flags.forEach((flag) => params.append("flag", flag));
  filters.projectIds?.forEach((projectId) => params.append("project", projectId));
  if (filters.sort) {
    params.set("sort", filters.sort);
  }
  if (filters.sortDirection) {
    params.set("sortDirection", filters.sortDirection);
  }

  const query = params.toString();
  return query ? `${path}?${query}` : path;
};
