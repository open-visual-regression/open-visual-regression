import { and, asc, count, desc, eq, exists, gt, ilike, isNull, lt, or, sql } from "drizzle-orm";

import { db, type DbClient } from "../db";
import { builds, projects } from "../schema";

export const findById = (id: string) =>
  db.query.projects.findFirst({ where: (projects, { eq }) => eq(projects.id, id) });

type GetProjectInput = {
  projectId: string;
  organizationId: string;
};

export const getProject = async ({ projectId, organizationId }: GetProjectInput) =>
  db.query.projects.findFirst({
    columns: {
      id: true,
      name: true,
      description: true,
      gitMainBranch: true,
      retentionDays: true,
      requiredReviewerCount: true,
      reloadBetweenSnapshots: true,
      combinedStatusCheck: true,
      totalBuildsCount: true,
      createdAt: true,
    },
    with: { creator: { columns: { id: true, name: true, email: true } } },
    where: (projects, { eq, and }) =>
      and(eq(projects.id, projectId), eq(projects.organizationId, organizationId)),
  });

type ProjectsFilter = {
  organizationId: string;
};

const buildProjectsFilter = ({ organizationId }: ProjectsFilter) =>
  eq(projects.organizationId, organizationId);

type ListProjectsInput = ProjectsFilter & {
  limit?: number;
  offset?: number;
};

export const listProjects = ({ organizationId, limit, offset }: ListProjectsInput) =>
  db.query.projects.findMany({
    columns: {
      id: true,
      name: true,
      description: true,
      gitMainBranch: true,
      retentionDays: true,
      requiredReviewerCount: true,
      reloadBetweenSnapshots: true,
      combinedStatusCheck: true,
      totalBuildsCount: true,
      createdAt: true,
    },
    with: { creator: { columns: { id: true, name: true, email: true } } },
    where: buildProjectsFilter({ organizationId }),
    orderBy: desc(projects.createdAt),
    limit,
    offset,
  });

export type ListProjectsResult = Awaited<ReturnType<typeof listProjects>>;

type ProjectsCursor = {
  totalBuildsCount: number;
  name: string;
  id: string;
};

// Matches the findAll sort order: totalBuildsCount DESC, name ASC, id ASC.
const getCursorFilter = (cursor: ProjectsCursor) =>
  or(
    lt(projects.totalBuildsCount, cursor.totalBuildsCount),
    and(
      eq(projects.totalBuildsCount, cursor.totalBuildsCount),
      or(
        gt(projects.name, cursor.name),
        and(eq(projects.name, cursor.name), gt(projects.id, cursor.id)),
      ),
    ),
  );

type FindAllInput = ProjectsFilter & {
  search?: string;
  limit: number;
  cursor?: ProjectsCursor;
};

export const findAll = async ({ organizationId, search, limit, cursor }: FindAllInput) => {
  const baseFilter = buildProjectsFilter({ organizationId });
  const searchFilter = search ? ilike(projects.name, `%${search}%`) : undefined;
  const cursorFilter = cursor ? getCursorFilter(cursor) : undefined;

  const rows = await db.query.projects.findMany({
    columns: {
      id: true,
      name: true,
      description: true,
      gitMainBranch: true,
      retentionDays: true,
      requiredReviewerCount: true,
      reloadBetweenSnapshots: true,
      combinedStatusCheck: true,
      totalBuildsCount: true,
      createdAt: true,
    },
    with: { creator: { columns: { id: true, name: true, email: true } } },
    where: and(baseFilter, searchFilter, cursorFilter),
    orderBy: [desc(projects.totalBuildsCount), asc(projects.name), asc(projects.id)],
    limit: limit + 1,
  });

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows.at(-1);
  const nextCursor =
    hasMore && lastRow
      ? { totalBuildsCount: lastRow.totalBuildsCount, name: lastRow.name, id: lastRow.id }
      : null;

  return { projects: pageRows, nextCursor };
};

export type FindAllResult = Awaited<ReturnType<typeof findAll>>;

export const countProjects = async ({ organizationId }: ProjectsFilter) => {
  const [result] = await db
    .select({ count: count() })
    .from(projects)
    .where(buildProjectsFilter({ organizationId }));

  return result?.count ?? 0;
};

export const addProject = async (values: typeof projects.$inferInsert) => {
  const [project] = await db.insert(projects).values(values).returning();
  return project;
};

export const updateProject = async (id: string, patch: Partial<typeof projects.$inferInsert>) => {
  const [project] = await db.update(projects).set(patch).where(eq(projects.id, id)).returning();
  return project;
};

export const lock = async (projectId: string, tx: DbClient) => {
  await tx
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.id, projectId))
    .for("no key update");
};

export const incrementTotalBuildsCount = async (projectId: string, tx: DbClient = db) => {
  await tx
    .update(projects)
    .set({ totalBuildsCount: sql`${projects.totalBuildsCount} + 1` })
    .where(eq(projects.id, projectId));
};

export const deleteProject = async (id: string, organizationId: string, tx: DbClient = db) => {
  const [deleted] = await tx
    .delete(projects)
    .where(and(eq(projects.id, id), eq(projects.organizationId, organizationId)))
    .returning();
  return deleted;
};

export type ListProjectsResultDbSchema = Awaited<ReturnType<typeof listProjects>>;

export type ProjectDbSchema = ListProjectsResultDbSchema[number];

export type ProjectCreatorDbSchema = ProjectDbSchema["creator"];

export const findIdsNeedingFlakyScan = async (): Promise<string[]> => {
  const rows = await db
    .select({ id: projects.id })
    .from(projects)
    .where(
      exists(
        db
          .select({ one: sql`1` })
          .from(builds)
          .where(
            and(
              eq(builds.projectId, projects.id),
              eq(builds.branch, projects.gitMainBranch),
              or(isNull(projects.flakyScannedAt), gt(builds.updatedAt, projects.flakyScannedAt)),
            ),
          ),
      ),
    );
  return rows.map((row) => row.id);
};
