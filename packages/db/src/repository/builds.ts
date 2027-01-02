import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  max,
  min,
  ne,
  not,
  notExists,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db, type DbClient } from "../db";
import {
  baselines,
  stackedBuilds,
  buildExtractDefaults,
  builds,
  diffs,
  gitIntegrations,
  projects,
  snapshots,
  type BuildProcessingStatus,
  type BuildReviewStatus,
  type SnapshotStatus,
} from "../schema";
import { type TimeBuckets, timeBucket } from "../timeBucket";

type CreateInput = typeof builds.$inferInsert & { tx?: DbClient };

export const create = async ({ tx = db, ...values }: CreateInput) => {
  const [build] = await tx.insert(builds).values(values).returning();
  return build;
};

export const createIfAbsent = async ({ tx = db, ...values }: CreateInput) => {
  const [build] = await tx.insert(builds).values(values).onConflictDoNothing().returning();
  return build;
};

export const findById = (id: string) =>
  db.query.builds.findFirst({ where: (builds, { eq }) => eq(builds.id, id) });

const FINISHED_PROCESSING_STATUSES: BuildProcessingStatus[] = ["success", "error", "canceled"];

// Timings are set once, so a snapshot rebuild or a later review keeps the first run's timings.
const markStarted = () => ({ startedAt: sql<string>`coalesce(${builds.startedAt}, now())` });

const markCompletedIfFinished = (processingStatus: BuildProcessingStatus) =>
  FINISHED_PROCESSING_STATUSES.includes(processingStatus)
    ? { completedAt: sql<string>`coalesce(${builds.completedAt}, now())` }
    : {};

export const updateProcessingStatus = async (
  id: string,
  processingStatus: BuildProcessingStatus,
  errorMessage?: string | null,
  tx: DbClient = db,
) => {
  const [build] = await tx
    .update(builds)
    .set({ processingStatus, errorMessage, ...markCompletedIfFinished(processingStatus) })
    .where(and(eq(builds.id, id), ne(builds.processingStatus, "canceled")))
    .returning();
  return build;
};

// Only the call that starts a queued build gets it back.
export const startProcessing = async (id: string) => {
  const [build] = await db
    .update(builds)
    .set({ processingStatus: "processing", ...markStarted() })
    .where(and(eq(builds.id, id), eq(builds.processingStatus, "queued")))
    .returning();
  return build;
};

/** Lock a build before updating its snapshots, so two transactions don't deadlock on them. */
export const lock = async (id: string, tx: DbClient): Promise<void> => {
  await tx.select({ id: builds.id }).from(builds).where(eq(builds.id, id)).for("no key update");
};

export const IN_PROGRESS_STATUSES: BuildProcessingStatus[] = ["queued", "processing"];

/** Lock a build and return whether it is still in progress. */
export const lockIfInProgress = async (id: string, tx: DbClient): Promise<boolean> => {
  const [build] = await tx
    .select({ id: builds.id })
    .from(builds)
    .where(and(eq(builds.id, id), inArray(builds.processingStatus, IN_PROGRESS_STATUSES)))
    .for("no key update");
  return build !== undefined;
};

export const cancelIfInProgress = async (
  id: string,
  canceledBy: string | null,
  tx: DbClient = db,
) => {
  const [build] = await tx
    .update(builds)
    .set({
      processingStatus: "canceled",
      errorMessage: null,
      canceledBy,
      ...markCompletedIfFinished("canceled"),
    })
    .where(and(eq(builds.id, id), inArray(builds.processingStatus, IN_PROGRESS_STATUSES)))
    .returning();
  return build;
};

type UpdateResultInput = {
  processingStatus: BuildProcessingStatus;
  reviewStatus: BuildReviewStatus;
  errorMessage?: string | null;
};

export const updateResult = async (id: string, result: UpdateResultInput) => {
  const [build] = await db
    .update(builds)
    .set({ ...result, ...markCompletedIfFinished(result.processingStatus) })
    .where(and(eq(builds.id, id), ne(builds.processingStatus, "canceled")))
    .returning();
  return build;
};

export const updateReviewStatus = async (id: string, reviewStatus: BuildReviewStatus) => {
  const [build] = await db
    .update(builds)
    .set({ reviewStatus })
    .where(and(eq(builds.id, id), ne(builds.processingStatus, "canceled")))
    .returning();
  return build;
};

export type BuildDbSchema = Awaited<ReturnType<typeof findById>>;

export type SortDirection = "asc" | "desc";

export type BuildsCursor = {
  createdAt: string;
  id: string;
};

export type StatusFilter = {
  processingStatus: BuildProcessingStatus;
  reviewStatus?: BuildReviewStatus;
};

export type BuildFilters = {
  organizationId?: string;
  projectIds?: string[];
  branches?: string[];
  commitShas?: string[];
  authors?: string[];
  search?: string;
  processingStatus?: BuildProcessingStatus;
  processingStatuses?: BuildProcessingStatus[];
  reviewStatus?: BuildReviewStatus;
  statuses?: StatusFilter[];
  createdBefore?: BuildsCursor;
  createdAfter?: BuildsCursor;
};

const getStatusFilter = (statuses?: StatusFilter[]) =>
  statuses?.length
    ? or(
        ...statuses.map((status) =>
          and(
            eq(builds.processingStatus, status.processingStatus),
            status.reviewStatus ? eq(builds.reviewStatus, status.reviewStatus) : undefined,
          ),
        ),
      )
    : undefined;

/** Matches full and short SHAs. "g" sorts after every hex digit, so a range covers each prefix. */
const getCommitFilter = (commitShas?: string[]) =>
  commitShas?.length
    ? or(
        ...commitShas.map((commitSha) =>
          and(gte(builds.commitSha, commitSha), lt(builds.commitSha, `${commitSha}g`)),
        ),
      )
    : undefined;

const getFilters = ({
  organizationId,
  projectIds,
  branches,
  commitShas,
  authors,
  search,
  processingStatus,
  processingStatuses,
  reviewStatus,
  statuses,
  createdBefore,
  createdAfter,
}: BuildFilters) =>
  and(
    organizationId ? eq(projects.organizationId, organizationId) : undefined,
    projectIds?.length ? inArray(builds.projectId, projectIds) : undefined,
    branches?.length ? inArray(builds.branch, branches) : undefined,
    getCommitFilter(commitShas),
    authors?.length ? inArray(builds.author, authors) : undefined,
    search ? ilike(builds.name, `%${search}%`) : undefined,
    processingStatus ? eq(builds.processingStatus, processingStatus) : undefined,
    processingStatuses?.length ? inArray(builds.processingStatus, processingStatuses) : undefined,
    reviewStatus ? eq(builds.reviewStatus, reviewStatus) : undefined,
    getStatusFilter(statuses),
    createdBefore
      ? sql`(${builds.createdAt}, ${builds.id}) < (${createdBefore.createdAt}::timestamp, ${createdBefore.id}::uuid)`
      : undefined,
    createdAfter
      ? sql`(${builds.createdAt}, ${builds.id}) > (${createdAfter.createdAt}::timestamp, ${createdAfter.id}::uuid)`
      : undefined,
  );

type FindManyOptions = {
  limit?: number;
  sortDirection?: SortDirection;
};

const earlierBuilds = alias(builds, "earlier_builds");

const runNumberExpr = sql<number>`(${db
  .select({ count: count() })
  .from(earlierBuilds)
  .where(
    and(
      eq(earlierBuilds.commitSha, builds.commitSha),
      eq(earlierBuilds.projectId, builds.projectId),
      eq(earlierBuilds.branch, builds.branch),
      sql`(${earlierBuilds.createdAt}, ${earlierBuilds.id}) < (${builds.createdAt}, ${builds.id})`,
    ),
  )}) + 1`.mapWith(Number);

export const findRunNumber = async (id: string): Promise<number | undefined> => {
  const [row] = await db.select({ runNumber: runNumberExpr }).from(builds).where(eq(builds.id, id));
  return row?.runNumber;
};

export const findMany = async (
  filters: BuildFilters,
  { limit, sortDirection = "desc" }: FindManyOptions = {},
) => {
  const orderFn = sortDirection === "asc" ? asc : desc;

  const query = db
    .select({
      id: builds.id,
      projectId: builds.projectId,
      projectName: projects.name,
      branch: builds.branch,
      errorMessage: builds.errorMessage,
      commitSha: builds.commitSha,
      name: builds.name,
      author: builds.author,
      processingStatus: builds.processingStatus,
      reviewStatus: builds.reviewStatus,
      buildType: builds.buildType,
      createdAt: builds.createdAt,
      startedAt: builds.startedAt,
      completedAt: builds.completedAt,
      runNumber: runNumberExpr,
    })
    .from(builds)
    .innerJoin(projects, eq(builds.projectId, projects.id))
    .where(getFilters(filters))
    .orderBy(orderFn(builds.createdAt), orderFn(builds.id));

  return limit === undefined ? query : query.limit(limit);
};

const hasSnapshotWithStatus = (...statuses: SnapshotStatus[]) =>
  exists(
    db
      .select({ id: snapshots.id })
      .from(snapshots)
      .where(and(eq(snapshots.buildId, builds.id), inArray(snapshots.status, statuses))),
  );

const hasNoSnapshotsLeftToTake = and(
  exists(db.select({ id: snapshots.id }).from(snapshots).where(eq(snapshots.buildId, builds.id))),
  not(hasSnapshotWithStatus("queued", "processing")),
  or(ne(builds.processingStatus, "canceled"), not(hasSnapshotWithStatus("canceled"))),
);

const isWaitingForParentBuild = and(
  exists(db.select({ id: snapshots.id }).from(snapshots).where(eq(snapshots.buildId, builds.id))),
  exists(
    db
      .select({ id: stackedBuilds.buildId })
      .from(stackedBuilds)
      .where(and(eq(stackedBuilds.buildId, builds.id), ne(stackedBuilds.status, "resolved"))),
  ),
  notExists(
    db
      .select({ id: snapshots.id })
      .from(snapshots)
      .where(
        and(
          eq(snapshots.buildId, builds.id),
          inArray(snapshots.status, ["queued", "processing", "canceled"]),
          isNull(snapshots.queuedReason),
        ),
      ),
  ),
);

type FindParentBuildCandidatesInput = {
  projectId: string;
  commitShas: string[];
  excludedBranches: string[];
};

/** Newest first. `isCaptured` is true once a build has no snapshots left to take. */
export const findParentBuildCandidates = ({
  projectId,
  commitShas,
  excludedBranches,
}: FindParentBuildCandidatesInput) => {
  return db
    .select({
      id: builds.id,
      commitSha: builds.commitSha,
      processingStatus: builds.processingStatus,
      isUploaded: isNotNull(buildExtractDefaults.buildId).mapWith(Boolean),
      isCaptured: sql`${hasNoSnapshotsLeftToTake}`.mapWith(Boolean),
    })
    .from(builds)
    .leftJoin(buildExtractDefaults, eq(buildExtractDefaults.buildId, builds.id))
    .where(
      and(
        eq(builds.projectId, projectId),
        inArray(builds.commitSha, commitShas),
        notInArray(builds.branch, excludedBranches),
      ),
    )
    .orderBy(desc(builds.createdAt), desc(builds.id));
};

export type ParentBuildCandidate = Awaited<ReturnType<typeof findParentBuildCandidates>>[number];

type FindLatestForCommitInput = {
  organizationId: string;
  commitSha: string;
};

export const findLatestForCommit = ({ organizationId, commitSha }: FindLatestForCommitInput) =>
  db
    .selectDistinctOn([builds.projectId], {
      id: builds.id,
      projectId: builds.projectId,
      projectName: projects.name,
      combinedStatusCheck: builds.combinedStatusCheck,
      branch: builds.branch,
      commitSha: builds.commitSha,
      processingStatus: builds.processingStatus,
      reviewStatus: builds.reviewStatus,
      createdAt: builds.createdAt,
      fallbackReason: stackedBuilds.fallbackReason,
      integration: {
        provider: gitIntegrations.provider,
        repoIdentifier: gitIntegrations.repoIdentifier,
        authType: gitIntegrations.authType,
        statusChecksEnabled: gitIntegrations.statusChecksEnabled,
      },
    })
    .from(builds)
    .innerJoin(projects, eq(builds.projectId, projects.id))
    .leftJoin(gitIntegrations, eq(gitIntegrations.projectId, builds.projectId))
    .leftJoin(stackedBuilds, eq(stackedBuilds.buildId, builds.id))
    .where(and(eq(builds.commitSha, commitSha), eq(projects.organizationId, organizationId)))
    .orderBy(asc(builds.projectId), desc(builds.createdAt), desc(builds.id));

export type CommitBuildDbSchema = Awaited<ReturnType<typeof findLatestForCommit>>[number];

const countMatching = async (filters: BuildFilters): Promise<number> => {
  const [result] = await db
    .select({ count: count() })
    .from(builds)
    .innerJoin(projects, eq(builds.projectId, projects.id))
    .where(getFilters(filters));

  return result?.count ?? 0;
};

type FindAllInput = Omit<BuildFilters, "createdBefore" | "createdAfter"> & {
  organizationId: string;
  sortDirection?: SortDirection;
  limit: number;
  cursor?: BuildsCursor;
};

// Keyset pagination on (createdAt, id): matches the composite index and stays
// stable when new builds are inserted at the top mid-scroll.
const getCursorFilter = (
  cursor: BuildsCursor | undefined,
  sortDirection: SortDirection,
): Pick<BuildFilters, "createdAfter" | "createdBefore"> => {
  if (!cursor) {
    return {};
  }

  return sortDirection === "asc" ? { createdAfter: cursor } : { createdBefore: cursor };
};

export const findAll = async ({
  sortDirection = "desc",
  limit,
  cursor,
  ...filters
}: FindAllInput) => {
  const [rows, total] = await Promise.all([
    findMany(
      { ...filters, ...getCursorFilter(cursor, sortDirection) },
      { limit: limit + 1, sortDirection },
    ),
    countMatching(filters),
  ]);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows.at(-1);
  const nextCursor = hasMore && lastRow ? { createdAt: lastRow.createdAt, id: lastRow.id } : null;

  return { builds: pageRows, total, nextCursor };
};

export type FindAllResult = Awaited<ReturnType<typeof findAll>>;

export type BuildListItemDbSchema = FindAllResult["builds"][number];

export type BuildDisplayStatus =
  | "queued"
  | "processing"
  | "needs_review"
  | "unchanged"
  | "auto_approved"
  | "approved"
  | "rejected"
  | "error"
  | "canceled";

const buildDisplayStatusExpr = sql<BuildDisplayStatus>`case
  when ${builds.processingStatus} = 'error' then 'error'
  when ${builds.processingStatus} = 'canceled' then 'canceled'
  when ${builds.processingStatus} = 'queued' then 'queued'
  when ${builds.processingStatus} = 'processing' then 'processing'
  when ${builds.reviewStatus} = 'rejected' then 'rejected'
  when ${builds.reviewStatus} = 'needs_review' then 'needs_review'
  when ${builds.reviewStatus} = 'approved' then 'approved'
  when ${builds.reviewStatus} = 'auto_approved' then 'auto_approved'
  else 'unchanged'
end`;

const buildStatusDisplayOrder: BuildDisplayStatus[] = [
  "queued",
  "processing",
  "needs_review",
  "unchanged",
  "auto_approved",
  "approved",
  "rejected",
  "error",
  "canceled",
];

export type BuildOptionsScope = {
  organizationId: string;
  projectId?: string;
};

const getScopeFilter = ({ organizationId, projectId }: BuildOptionsScope) =>
  and(
    eq(projects.organizationId, organizationId),
    projectId ? eq(builds.projectId, projectId) : undefined,
  );

export const findStatuses = async (scope: BuildOptionsScope): Promise<BuildDisplayStatus[]> => {
  const rows = await db
    .selectDistinct({ status: buildDisplayStatusExpr })
    .from(builds)
    .innerJoin(projects, eq(builds.projectId, projects.id))
    .where(getScopeFilter(scope));

  const present = new Set(rows.map((row) => row.status));
  return buildStatusDisplayOrder.filter((status) => present.has(status));
};

export type BuildThroughputStatus = Exclude<BuildDisplayStatus, "approved" | "rejected">;

const buildThroughputStatusExpr = sql<BuildThroughputStatus>`case
  when ${buildDisplayStatusExpr} in ('approved', 'rejected') then 'needs_review'
  else ${buildDisplayStatusExpr}
end`;

type CountCreatedByStatusInput = {
  organizationId: string;
  buckets: TimeBuckets;
};

export const countCreatedByStatus = ({ organizationId, buckets }: CountCreatedByStatusInput) => {
  const startsAt = timeBucket(builds.createdAt, buckets);

  return db
    .select({ startsAt, status: buildThroughputStatusExpr, count: count() })
    .from(builds)
    .innerJoin(projects, eq(builds.projectId, projects.id))
    .where(and(eq(projects.organizationId, organizationId), gte(builds.createdAt, buckets.since)))
    .groupBy(startsAt, buildThroughputStatusExpr);
};

type SearchOptions = {
  search?: string;
  limit: number;
};

const defaultBranchesQuery = ({ organizationId, projectId }: BuildOptionsScope) =>
  db
    .select({ branch: projects.gitMainBranch })
    .from(projects)
    .where(
      and(
        eq(projects.organizationId, organizationId),
        projectId ? eq(projects.id, projectId) : undefined,
      ),
    );

export const findBranches = async (
  scope: BuildOptionsScope,
  { search, limit }: SearchOptions,
): Promise<string[]> => {
  const rows = await db
    .select({ branch: builds.branch })
    .from(builds)
    .innerJoin(projects, eq(builds.projectId, projects.id))
    .where(and(getScopeFilter(scope), search ? ilike(builds.branch, `%${search}%`) : undefined))
    .groupBy(builds.branch)
    .orderBy(
      // An exact match (ignoring case) comes first, so the limit can't cut it off when many
      // branches contain the search.
      ...(search ? [desc(ilike(builds.branch, search))] : []),
      // Default branches come next: the project's, or across an organization, any project's.
      desc(inArray(builds.branch, defaultBranchesQuery(scope))),
      asc(builds.branch),
    )
    .limit(limit);

  return rows.map((row) => row.branch);
};

export const findAuthors = async (
  scope: BuildOptionsScope,
  { search, limit }: SearchOptions,
): Promise<string[]> => {
  const rows = await db
    .select({ author: builds.author })
    .from(builds)
    .innerJoin(projects, eq(builds.projectId, projects.id))
    .where(
      and(
        getScopeFilter(scope),
        isNotNull(builds.author),
        search ? ilike(builds.author, `%${search}%`) : undefined,
      ),
    )
    .groupBy(builds.author)
    .orderBy(
      // An exact match (ignoring case) comes first, so the limit can't cut it off when many
      // authors contain the search.
      ...(search ? [desc(ilike(builds.author, search))] : []),
      asc(builds.author),
    )
    .limit(limit);

  return rows.map((row) => row.author!);
};

export const findCommitShas = async (
  scope: BuildOptionsScope,
  { search, limit }: SearchOptions,
): Promise<string[]> => {
  const rows = await db
    .select({ commitSha: builds.commitSha })
    .from(builds)
    .innerJoin(projects, eq(builds.projectId, projects.id))
    .where(and(getScopeFilter(scope), search ? ilike(builds.commitSha, `%${search}%`) : undefined))
    .groupBy(builds.commitSha)
    .orderBy(desc(max(builds.createdAt)))
    .limit(limit);

  return rows.map((row) => row.commitSha);
};

export const findExpiredPage = async (
  projectId: string,
  cutoff: string,
  limit: number,
): Promise<string[]> => {
  const rows = await db
    .select({ id: builds.id })
    .from(builds)
    .where(
      and(
        eq(builds.projectId, projectId),
        lt(builds.createdAt, cutoff),
        notExists(
          db
            .select({ one: sql`1` })
            .from(snapshots)
            .innerJoin(baselines, eq(baselines.snapshotId, snapshots.id))
            .where(eq(snapshots.buildId, builds.id)),
        ),
      ),
    )
    .orderBy(asc(builds.createdAt), asc(builds.id))
    .limit(limit);

  return rows.map((row) => row.id);
};

export const removeMany = async (tx: DbClient, ids: string[]): Promise<void> => {
  if (ids.length === 0) {
    return;
  }

  await tx.delete(builds).where(inArray(builds.id, ids));
};

export type StaleBuild = {
  id: string;
  projectId: string;
  createdAt: string;
};

export const findStale = async (
  cutoff: string,
  limit: number,
  after?: BuildsCursor,
): Promise<StaleBuild[]> => {
  const diffSnapshots = alias(snapshots, "diff_snapshots");

  return db
    .select({ id: builds.id, projectId: builds.projectId, createdAt: builds.createdAt })
    .from(builds)
    .where(
      and(
        inArray(builds.processingStatus, ["queued", "processing"]),
        lt(builds.createdAt, cutoff),
        after
          ? sql`(${builds.createdAt}, ${builds.id}) > (${after.createdAt}::timestamp, ${after.id}::uuid)`
          : undefined,
        notExists(
          db
            .select({ one: sql`1` })
            .from(snapshots)
            .where(and(eq(snapshots.buildId, builds.id), gt(snapshots.updatedAt, cutoff))),
        ),
        notExists(
          db
            .select({ one: sql`1` })
            .from(diffs)
            .innerJoin(diffSnapshots, eq(diffs.snapshotId, diffSnapshots.id))
            .where(and(eq(diffSnapshots.buildId, builds.id), gt(diffs.updatedAt, cutoff))),
        ),
        // A build waiting for its parent build is idle once its own snapshots are taken.
        not(isWaitingForParentBuild!),
      ),
    )
    .orderBy(asc(builds.createdAt), asc(builds.id))
    .limit(limit);
};

export type InProgressBuilds = {
  processingStatus: BuildProcessingStatus;
  count: number;
  oldestCreatedAt: string | null;
};

export const summarizeInProgress = async (): Promise<InProgressBuilds[]> =>
  db
    .select({
      processingStatus: builds.processingStatus,
      count: count(),
      oldestCreatedAt: min(builds.createdAt),
    })
    .from(builds)
    .where(inArray(builds.processingStatus, ["queued", "processing"]))
    .groupBy(builds.processingStatus);
