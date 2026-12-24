import { z } from "zod";

import { buildStatusSchema } from "@ovr/api/contracts/builds";

const toArray = (value: string | string[] | undefined) => {
  if (value === undefined) {
    return undefined;
  }

  return Array.isArray(value) ? value : [value];
};

const buildsSearchParamsSchema = z.object({
  search: z.string().optional().catch(undefined),
  project: z.preprocess(toArray, z.array(z.uuidv7())).optional().catch(undefined),
  status: z.preprocess(toArray, z.array(buildStatusSchema)).optional().catch(undefined),
  branch: z.preprocess(toArray, z.array(z.string())).optional().catch(undefined),
  author: z.preprocess(toArray, z.array(z.string())).optional().catch(undefined),
  commit: z.preprocess(toArray, z.array(z.string())).optional().catch(undefined),
});

export const parseBuildsSearchParams = (
  searchParams: Record<string, string | string[] | undefined>,
) => {
  const {
    search,
    project: projectIds = [],
    status: statuses = [],
    branch: branches = [],
    author: authors = [],
    commit: commitShas = [],
  } = buildsSearchParamsSchema.parse(searchParams);

  return { search, projectIds, statuses, branches, authors, commitShas };
};
