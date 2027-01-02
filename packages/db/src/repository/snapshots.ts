import {
  and,
  asc,
  count as countRows,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  notInArray,
  or,
  type SQL,
  type SQLWrapper,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db, type DbClient } from "../db";
import { toInsertBatches } from "../insertBatches";
import {
  buildMedianCaptureDurations,
  baselines,
  builds,
  diffs,
  flakySnapshots,
  projects,
  snapshotRetries,
  snapshots,
  type SnapshotStatus,
  type SnapshotThroughputStatus,
} from "../schema";
import type { SortDirection } from "./builds";
import { FLAKY_RETRY_RESULTS } from "./snapshotRetries";

export type SnapshotDisplayStatusCounts = {
  unchanged: number;
  auto_approved: number;
  approved: number;
  needs_review: number;
  rejected: number;
  error: number;
  canceled: number;
  skipped: number;
  queued: number;
  processing: number;
};

type CreateManyInput = { values: (typeof snapshots.$inferInsert)[]; tx?: DbClient };

export const createMany = async ({ values, tx = db }: CreateManyInput) => {
  const created: (typeof snapshots.$inferSelect)[] = [];

  for (const batch of toInsertBatches(values)) {
    created.push(...(await tx.insert(snapshots).values(batch).returning()));
  }

  return created;
};

type CreateForBuildInput = { buildId: string; values: (typeof snapshots.$inferInsert)[] };

export const createForBuild = ({ buildId, values }: CreateForBuildInput) =>
  db.transaction(async (tx) => {
    await tx
      .select({ id: builds.id })
      .from(builds)
      .where(eq(builds.id, buildId))
      .for("no key update");

    const existing = await tx.query.snapshots.findFirst({
      columns: { id: true },
      where: (snapshots, { eq }) => eq(snapshots.buildId, buildId),
    });

    return existing ? [] : createMany({ values, tx });
  });

export const findByBuild = (buildId: string) =>
  db.query.snapshots.findMany({
    where: (snapshots, { eq }) => eq(snapshots.buildId, buildId),
    orderBy: (snapshots, { asc }) => [
      asc(snapshots.targetId),
      asc(snapshots.browser),
      asc(snapshots.viewportWidth),
      asc(snapshots.viewportHeight),
      asc(snapshots.id),
    ],
  });

export const findById = (id: string) =>
  db.query.snapshots.findFirst({ where: (snapshots, { eq }) => eq(snapshots.id, id) });

export const updateStatus = async (id: string, status: SnapshotStatus) => {
  const [snapshot] = await db
    .update(snapshots)
    .set(
      status === "processing" ? { status, startedAt: sql`now()`, completedAt: null } : { status },
    )
    .where(and(eq(snapshots.id, id), ne(snapshots.status, "canceled")))
    .returning();
  return snapshot;
};

type UpdateCaptureResultInput = {
  status: SnapshotStatus;
  imagePath: string;
  imageHash: string;
  imageWidth: number;
  imageHeight: number;
  hasRenderError: boolean;
  hasUncaughtPageError: boolean;
  errorMessage: string | null;
  captureDurationMs: number;
  tx?: DbClient;
};

export const updateCaptureResult = async (
  id: string,
  { tx = db, ...result }: UpdateCaptureResultInput,
) => {
  const [snapshot] = await tx
    .update(snapshots)
    .set({ ...result, completedAt: sql`now()` })
    .where(and(eq(snapshots.id, id), ne(snapshots.status, "canceled")))
    .returning();
  return snapshot;
};

type ImageSizeInput = {
  imageWidth: number;
  imageHeight: number;
};

export const setImageSize = async (id: string, { imageWidth, imageHeight }: ImageSizeInput) => {
  await db.update(snapshots).set({ imageWidth, imageHeight }).where(eq(snapshots.id, id));
};

export const setVariant = async (id: string, variantId: string, tx: DbClient = db) => {
  const [snapshot] = await tx
    .update(snapshots)
    .set({ variantId })
    .where(eq(snapshots.id, id))
    .returning();
  return snapshot;
};

type CaptureKey = {
  projectId: string;
  browser: string;
  viewportWidth: number;
  viewportHeight: number;
  targetId: string;
};

type CapturedImage = { imageHash: string; imagePath: string };

/** The images of the latest other captures of a story that look exactly like the given one, newest first. */
export const findIdenticalCaptures = (
  { projectId, browser, viewportWidth, viewportHeight, targetId }: CaptureKey,
  { imageHash, imagePath }: CapturedImage,
  limit: number,
) =>
  db
    .select({ imagePath: snapshots.imagePath })
    .from(snapshots)
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .where(
      and(
        eq(snapshots.browser, browser),
        eq(snapshots.viewportWidth, viewportWidth),
        eq(snapshots.viewportHeight, viewportHeight),
        eq(snapshots.targetId, targetId),
        eq(snapshots.imageHash, imageHash),
        ne(snapshots.imagePath, imagePath),
        eq(builds.projectId, projectId),
      ),
    )
    .orderBy(desc(snapshots.id))
    .limit(limit);

export type UpdateImageInput = Pick<
  typeof snapshots.$inferSelect,
  "imagePath" | "imageHash" | "imageWidth" | "imageHeight" | "hasUncaughtPageError"
>;

export const updateImage = async (id: string, image: UpdateImageInput, tx: DbClient = db) => {
  const [snapshot] = await tx.update(snapshots).set(image).where(eq(snapshots.id, id)).returning();
  return snapshot;
};

export const setBaseline = async (id: string, baselineSnapshotId: string | null) => {
  await db.update(snapshots).set({ baselineSnapshotId }).where(eq(snapshots.id, id));
};

type SetBaselinesFromBuildInput = { buildId: string; sourceBuildId: string; tx?: DbClient };

export const setBaselinesFromBuild = async ({
  buildId,
  sourceBuildId,
  tx = db,
}: SetBaselinesFromBuildInput) => {
  const source = alias(snapshots, "source_snapshots");

  await tx
    .update(snapshots)
    .set({
      baselineSnapshotId: sql`case when ${source.status} = 'skipped' then ${source.baselineSnapshotId} else ${source.id} end`,
    })
    .from(source)
    .where(
      and(
        eq(snapshots.buildId, buildId),
        ne(snapshots.status, "skipped"),
        eq(source.buildId, sourceBuildId),
        inArray(source.status, ["success", "skipped"]),
        eq(source.hasRenderError, false),
        eq(source.targetId, snapshots.targetId),
        eq(source.browser, snapshots.browser),
        eq(source.viewportWidth, snapshots.viewportWidth),
        eq(source.viewportHeight, snapshots.viewportHeight),
      ),
    );
};

export const findQueuedForParentBuild = (buildId: string) =>
  db
    .select({
      id: snapshots.id,
      targetId: snapshots.targetId,
      browser: snapshots.browser,
      externalRequestAllowlist: snapshots.externalRequestAllowlist,
      deviceScaleFactor: snapshots.deviceScaleFactor,
    })
    .from(snapshots)
    .where(
      and(
        eq(snapshots.buildId, buildId),
        eq(snapshots.status, "queued"),
        eq(snapshots.queuedReason, "parent_build_pending"),
      ),
    )
    .orderBy(
      asc(snapshots.targetId),
      asc(snapshots.browser),
      asc(snapshots.viewportWidth),
      asc(snapshots.viewportHeight),
      asc(snapshots.id),
    );

/** Skips the pending snapshots that the parent build has, and returns how many there were. */
export const skipQueuedForParentBuild = async (
  buildId: string,
  tx: DbClient = db,
): Promise<number> => {
  const { rowCount } = await tx
    .update(snapshots)
    .set({ status: "skipped", queuedReason: null })
    .where(
      and(
        eq(snapshots.buildId, buildId),
        eq(snapshots.status, "queued"),
        isNotNull(snapshots.baselineSnapshotId),
        eq(snapshots.queuedReason, "parent_build_pending"),
      ),
    );

  return rowCount ?? 0;
};

export const clearQueuedReason = async (buildId: string): Promise<void> => {
  await db
    .update(snapshots)
    .set({ queuedReason: null })
    .where(and(eq(snapshots.buildId, buildId), isNotNull(snapshots.queuedReason)));
};

export const markErrored = async (id: string, errorMessage: string) => {
  const [snapshot] = await db
    .update(snapshots)
    .set({ status: "error", errorMessage, completedAt: sql`now()` })
    .where(and(eq(snapshots.id, id), ne(snapshots.status, "canceled")))
    .returning();
  return snapshot;
};

export const requeue = async (id: string, tx: DbClient = db) => {
  const [snapshot] = await tx
    .update(snapshots)
    .set({
      status: "queued",
      queuedReason: null,
      captureAttempt: sql`${snapshots.captureAttempt} + 1`,
      imagePath: null,
      imageHash: null,
      imageWidth: null,
      imageHeight: null,
      hasRenderError: false,
      hasUncaughtPageError: false,
      errorMessage: null,
      queuedAt: sql`now()`,
      startedAt: null,
      completedAt: null,
      captureDurationMs: null,
    })
    .where(eq(snapshots.id, id))
    .returning();
  return snapshot;
};

export const markUnfinishedAs = async (
  buildId: string,
  status: SnapshotStatus,
  tx: DbClient = db,
): Promise<string[]> => {
  const rows = await tx
    .update(snapshots)
    .set({ status, queuedReason: null, completedAt: sql`now()` })
    .where(
      and(
        eq(snapshots.buildId, buildId),
        notInArray(snapshots.status, ["success", "error", "canceled", "skipped"]),
      ),
    )
    .returning({ id: snapshots.id });
  return rows.map((row) => row.id);
};

export const countByBuild = async (buildId: string) => {
  const [result] = await db
    .select({ count: countRows() })
    .from(snapshots)
    .where(eq(snapshots.buildId, buildId));
  return result?.count ?? 0;
};

export const countToCapture = async (buildId: string) => {
  const [result] = await db
    .select({ count: countRows() })
    .from(snapshots)
    .where(and(eq(snapshots.buildId, buildId), ne(snapshots.status, "skipped")));
  return result?.count ?? 0;
};

// Joined laterally, one index lookup per snapshot. `limit 1` stops Postgres from flattening it
// into a plain join, which it plans as a scan of every diff in the table.
const snapshotDiff = db
  .select({
    id: diffs.id,
    processingStatus: diffs.processingStatus,
    reviewStatus: diffs.reviewStatus,
    diffImagePath: diffs.diffImagePath,
    baselineDiffImagePath: diffs.baselineDiffImagePath,
    diffPercent: diffs.diffPercent,
    pixelDiffCount: diffs.pixelDiffCount,
  })
  .from(diffs)
  .where(eq(diffs.snapshotId, snapshots.id))
  .limit(1)
  .as("snapshot_diff");

const displayStatusExpr = sql<SnapshotDisplayStatus>`case
  when ${snapshots.status} = 'skipped' then 'skipped'
  when ${snapshots.status} = 'error' or ${snapshots.hasRenderError} then 'error'
  when ${snapshots.status} = 'canceled' then 'canceled'
  when ${snapshots.status} = 'queued' then 'queued'
  when ${snapshots.status} = 'processing' then 'processing'
  when ${snapshotDiff.processingStatus} = 'canceled' then 'canceled'
  when ${snapshotDiff.id} is null or ${snapshotDiff.processingStatus} = 'pending' then 'queued'
  when ${snapshotDiff.processingStatus} = 'error' then 'error'
  when ${snapshotDiff.reviewStatus} = 'rejected' then 'rejected'
  when ${snapshotDiff.reviewStatus} = 'needs_review' then 'needs_review'
  when ${snapshotDiff.reviewStatus} = 'approved' then 'approved'
  when ${snapshotDiff.reviewStatus} = 'auto_approved' then 'auto_approved'
  else 'unchanged'
end`;

export const getDisplayStatusCounts = async (
  buildId: string,
): Promise<SnapshotDisplayStatusCounts> => {
  const rows = await db
    .select({ status: displayStatusExpr, count: countRows() })
    .from(snapshots)
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(eq(snapshots.buildId, buildId))
    .groupBy(displayStatusExpr);

  const counts: SnapshotDisplayStatusCounts = {
    unchanged: 0,
    auto_approved: 0,
    approved: 0,
    needs_review: 0,
    rejected: 0,
    error: 0,
    canceled: 0,
    skipped: 0,
    queued: 0,
    processing: 0,
  };

  for (const row of rows) {
    counts[row.status] = row.count;
  }

  return counts;
};

export type SnapshotDisplayStatus = keyof SnapshotDisplayStatusCounts;

const statusDisplayOrder: SnapshotDisplayStatus[] = [
  "auto_approved",
  "unchanged",
  "approved",
  "needs_review",
  "rejected",
  "error",
  "canceled",
  "skipped",
  "queued",
  "processing",
];

const hasFlakyRetry = exists(
  db
    .select({ id: snapshotRetries.id })
    .from(snapshotRetries)
    .where(
      and(
        eq(snapshotRetries.snapshotId, snapshots.id),
        inArray(snapshotRetries.result, FLAKY_RETRY_RESULTS),
      ),
    ),
);

const isFlaggedByDetection = exists(
  db
    .select({ id: flakySnapshots.id })
    .from(flakySnapshots)
    .innerJoin(builds, eq(builds.projectId, flakySnapshots.projectId))
    .where(
      and(
        eq(builds.id, snapshots.buildId),
        eq(flakySnapshots.browser, snapshots.browser),
        eq(flakySnapshots.viewportWidth, snapshots.viewportWidth),
        eq(flakySnapshots.viewportHeight, snapshots.viewportHeight),
        eq(flakySnapshots.targetId, snapshots.targetId),
      ),
    ),
);

const isFlaky = sql<boolean>`(${or(isFlaggedByDetection, hasFlakyRetry)})`.mapWith(Boolean);

const baselineSnapshots = alias(snapshots, "baseline_snapshots");

// A subquery rather than a join, so it only runs for the rows on the page.
const baselineImagePath = sql<string | null>`(${db
  .select({ imagePath: baselineSnapshots.imagePath })
  .from(baselineSnapshots)
  .where(eq(baselineSnapshots.id, snapshots.baselineSnapshotId))})`;

const comparedStatuses: SnapshotDisplayStatus[] = [
  "needs_review",
  "approved",
  "rejected",
  "auto_approved",
];

const comparedWithoutBaselineImage = isNull(snapshotDiff.pixelDiffCount);

const isNew = sql<boolean>`(${and(
  inArray(displayStatusExpr, comparedStatuses),
  comparedWithoutBaselineImage,
)})`.mapWith(Boolean);

export const findIsNew = async (id: string): Promise<boolean> => {
  const [row] = await db
    .select({ isNew })
    .from(snapshots)
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(eq(snapshots.id, id));
  return row?.isNew ?? false;
};

const isNewInBuild = (buildId: string | undefined) =>
  buildId ? isNew : sql<boolean>`false`.mapWith(Boolean);

export type SnapshotFlag = "flaky" | "warning" | "new";

const flagConditions = (buildId: string | undefined): Record<SnapshotFlag, SQL> => ({
  flaky: isFlaky,
  warning: eq(snapshots.hasUncaughtPageError, true),
  new: isNewInBuild(buildId),
});

const flagDisplayOrder: SnapshotFlag[] = ["new", "flaky", "warning"];

export type ListFilters = {
  organizationId?: string;
  buildId?: string;
  projectIds?: string[];
  baseline?: boolean;
  latestFlakyChange?: boolean;
  statuses?: SnapshotDisplayStatus[];
  browsers?: string[];
  viewports?: string[];
  flags?: SnapshotFlag[];
  search?: string;
};

const scopedProjects = alias(projects, "scoped_projects");

type BaselineScope = Pick<ListFilters, "organizationId" | "projectIds">;

const baselineSnapshotIds = ({ organizationId, projectIds }: BaselineScope) =>
  db
    .select({ id: baselines.snapshotId })
    .from(baselines)
    .innerJoin(scopedProjects, eq(scopedProjects.id, baselines.projectId))
    .where(
      and(
        organizationId ? eq(scopedProjects.organizationId, organizationId) : undefined,
        projectIds?.length ? inArray(scopedProjects.id, projectIds) : undefined,
      ),
    );

const isBaseline = (scope: BaselineScope) => inArray(snapshots.id, baselineSnapshotIds(scope));

const latestFlakyChangeIds = db
  .select({ id: flakySnapshots.latestChangeSnapshotId })
  .from(flakySnapshots)
  .where(isNotNull(flakySnapshots.latestChangeSnapshotId));

const listWhere = ({
  organizationId,
  buildId,
  projectIds,
  baseline,
  latestFlakyChange,
  statuses,
  browsers,
  viewports,
  flags,
  search,
}: ListFilters) =>
  and(
    organizationId ? eq(projects.organizationId, organizationId) : undefined,
    buildId ? eq(snapshots.buildId, buildId) : undefined,
    projectIds?.length ? inArray(builds.projectId, projectIds) : undefined,
    baseline ? isBaseline({ organizationId, projectIds }) : undefined,
    latestFlakyChange ? inArray(snapshots.id, latestFlakyChangeIds) : undefined,
    statuses?.length ? inArray(displayStatusExpr, statuses) : undefined,
    browsers?.length ? inArray(snapshots.browser, browsers) : undefined,
    viewports?.length ? inArray(snapshots.viewportName, viewports) : undefined,
    flags?.length ? or(...flags.map((flag) => flagConditions(buildId)[flag])) : undefined,
    search
      ? or(ilike(snapshots.targetTitle, `%${search}%`), ilike(snapshots.targetName, `%${search}%`))
      : undefined,
  );

export type SnapshotScope = Pick<ListFilters, "organizationId" | "buildId" | "baseline">;

export const findStatuses = async (scope: SnapshotScope): Promise<SnapshotDisplayStatus[]> => {
  const rows = await db
    .selectDistinct({ status: displayStatusExpr })
    .from(snapshots)
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(listWhere(scope));

  const present = new Set(rows.map((row) => row.status));
  return statusDisplayOrder.filter((status) => present.has(status));
};

export const findBrowsers = async (scope: SnapshotScope): Promise<string[]> => {
  const rows = await db
    .selectDistinct({ browser: snapshots.browser })
    .from(snapshots)
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .where(listWhere(scope))
    .orderBy(asc(snapshots.browser));

  return rows.map((row) => row.browser);
};

export const findViewports = async (scope: SnapshotScope): Promise<string[]> => {
  const rows = await db
    .selectDistinct({
      viewportName: snapshots.viewportName,
      viewportWidth: snapshots.viewportWidth,
    })
    .from(snapshots)
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .where(listWhere(scope))
    .orderBy(asc(snapshots.viewportWidth), asc(snapshots.viewportName));

  return [...new Set(rows.map((row) => row.viewportName))];
};

export const findFlags = async (scope: SnapshotScope): Promise<SnapshotFlag[]> => {
  const flaky = db
    .select({ id: snapshots.id })
    .from(flakySnapshots)
    .innerJoin(projects, eq(projects.id, flakySnapshots.projectId))
    .innerJoin(builds, eq(builds.projectId, flakySnapshots.projectId))
    .innerJoin(
      snapshots,
      and(
        eq(snapshots.buildId, builds.id),
        eq(snapshots.browser, flakySnapshots.browser),
        eq(snapshots.viewportWidth, flakySnapshots.viewportWidth),
        eq(snapshots.viewportHeight, flakySnapshots.viewportHeight),
        eq(snapshots.targetId, flakySnapshots.targetId),
      ),
    )
    .where(listWhere(scope))
    .limit(1);

  const flakyRetry = db
    .select({ id: snapshots.id })
    .from(snapshotRetries)
    .innerJoin(snapshots, eq(snapshots.id, snapshotRetries.snapshotId))
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .where(and(listWhere(scope), inArray(snapshotRetries.result, FLAKY_RETRY_RESULTS)))
    .limit(1);

  const warning = db
    .select({ id: snapshots.id })
    .from(snapshots)
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .where(and(listWhere(scope), eq(snapshots.hasUncaughtPageError, true)))
    .limit(1);

  const newSnapshot = db
    .select({ id: snapshots.id })
    .from(snapshots)
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(and(listWhere(scope), isNewInBuild(scope.buildId)))
    .limit(1);

  const [flakyRows, flakyRetryRows, warningRows, newRows] = await Promise.all([
    flaky,
    flakyRetry,
    warning,
    newSnapshot,
  ]);
  const present: Record<SnapshotFlag, boolean> = {
    flaky: flakyRows.length > 0 || flakyRetryRows.length > 0,
    warning: warningRows.length > 0,
    new: newRows.length > 0,
  };

  return flagDisplayOrder.filter((flag) => present[flag]);
};

// needs_review/rejected/approved share a tier so that reviewing a snapshot
// (which changes its reviewStatus) can't move it past its neighbors and
// reorder the grid or shift prev/next navigation underneath the reviewer.
const statusPriorityExpr = sql<number>`case (${displayStatusExpr})
  when 'error' then 1
  when 'needs_review' then 2
  when 'rejected' then 2
  when 'approved' then 2
  when 'auto_approved' then 3
  when 'unchanged' then 4
  when 'skipped' then 5
  when 'processing' then 6
  when 'queued' then 7
  when 'canceled' then 8
end`;

export type SnapshotSort = "status" | "name" | "duration";

export type SnapshotOrder = {
  sort: SnapshotSort;
  sortDirection: SortDirection;
};

export type SnapshotsCursor = {
  statusPriority?: number;
  captureDurationMs?: number | null;
  targetTitle: string;
  targetName: string;
  browser: string;
  viewportWidth: number;
  id: string;
};

const MAX_INTEGER = 2_147_483_647;

type SortRankValues = {
  statusPriority: SQLWrapper;
  captureDurationMs: SQLWrapper;
};

// Always sorted ascending: descending negates the value, which keeps ties in name order and
// snapshots without a duration last in both directions.
const getSortRank = (
  { sort, sortDirection }: SnapshotOrder,
  { statusPriority, captureDurationMs }: SortRankValues,
) => {
  const value = sort === "duration" ? captureDurationMs : statusPriority;
  const signedValue = sortDirection === "asc" ? value : sql`-(${value})`;
  return sql`coalesce(${signedValue}, ${MAX_INTEGER}::int)`;
};

const nameSortKey = [
  snapshots.targetTitle,
  snapshots.targetName,
  snapshots.browser,
  snapshots.viewportWidth,
  snapshots.id,
];

const getSortKey = (order: SnapshotOrder): SQLWrapper[] =>
  order.sort === "name"
    ? nameSortKey
    : [
        getSortRank(order, {
          statusPriority: statusPriorityExpr,
          captureDurationMs: snapshots.captureDurationMs,
        }),
        ...nameSortKey,
      ];

const getCursorSortKey = (cursor: SnapshotsCursor, order: SnapshotOrder) => {
  const nameValues = [
    sql`${cursor.targetTitle}::text`,
    sql`${cursor.targetName}::text`,
    sql`${cursor.browser}::text`,
    sql`${cursor.viewportWidth}::int`,
    sql`${cursor.id}::uuid`,
  ];

  if (order.sort === "name") {
    return nameValues;
  }

  const rank = getSortRank(order, {
    statusPriority: sql`${cursor.statusPriority ?? 0}::int`,
    captureDurationMs: sql`${cursor.captureDurationMs ?? null}::int`,
  });

  return [rank, ...nameValues];
};

const isReversed = ({ sort, sortDirection }: SnapshotOrder) =>
  sort === "name" && sortDirection === "desc";

const getOrderBy = (order: SnapshotOrder) => getSortKey(order).map(isReversed(order) ? desc : asc);

const getCursorFilter = (cursor: SnapshotsCursor, order: SnapshotOrder) => {
  const sortKey = sql.join(getSortKey(order), sql`, `);
  const cursorSortKey = sql.join(getCursorSortKey(cursor, order), sql`, `);

  return isReversed(order)
    ? sql`(${sortKey}) < (${cursorSortKey})`
    : sql`(${sortKey}) > (${cursorSortKey})`;
};

export type AdjacentSnapshotIds = {
  prevId: string | null;
  nextId: string | null;
  position: number | null;
  total: number | null;
};

// Neighbors come from sort position rather than set membership, and the viewed
// snapshot is counted at its own position even once a review drops it out of
// the filters, so reviewing never blanks prev/next or shrinks the count.
export const findAdjacentIds = async (
  snapshotId: string,
  { sort = "status", sortDirection = "asc", ...filters }: ListFilters & Partial<SnapshotOrder>,
): Promise<AdjacentSnapshotIds> => {
  const orderBy = sql.join(getOrderBy({ sort, sortDirection }), sql`, `);

  const ordered = db.$with("ordered").as(
    db
      .select({
        id: snapshots.id,
        prevId: sql<string | null>`lag(${snapshots.id}) over (order by ${orderBy})`.as("prev_id"),
        nextId: sql<string | null>`lead(${snapshots.id}) over (order by ${orderBy})`.as("next_id"),
        position: sql`row_number() over (order by ${orderBy})`.mapWith(Number).as("position"),
        total: sql`count(*) over ()`.mapWith(Number).as("total"),
      })
      .from(snapshots)
      .innerJoin(builds, eq(builds.id, snapshots.buildId))
      .innerJoin(projects, eq(projects.id, builds.projectId))
      .leftJoinLateral(snapshotDiff, sql`true`)
      .where(or(eq(snapshots.id, snapshotId), listWhere(filters))),
  );

  const [adjacent] = await db
    .with(ordered)
    .select({
      prevId: ordered.prevId,
      nextId: ordered.nextId,
      position: ordered.position,
      total: ordered.total,
    })
    .from(ordered)
    .where(eq(ordered.id, snapshotId));

  return adjacent ?? { prevId: null, nextId: null, position: null, total: null };
};

export type ListOptions = Partial<SnapshotOrder> & {
  limit: number;
  cursor?: SnapshotsCursor;
};

export const list = async ({
  sort = "status",
  sortDirection = "asc",
  limit,
  cursor,
  ...filters
}: ListFilters & ListOptions) => {
  const order = { sort, sortDirection };
  const rows = await db
    .select({
      id: snapshots.id,
      buildId: snapshots.buildId,
      projectId: projects.id,
      projectName: projects.name,
      targetId: snapshots.targetId,
      targetTitle: snapshots.targetTitle,
      targetName: snapshots.targetName,
      browser: snapshots.browser,
      viewportWidth: snapshots.viewportWidth,
      viewportHeight: snapshots.viewportHeight,
      viewportName: snapshots.viewportName,
      imagePath: snapshots.imagePath,
      baselineImagePath,
      hasUncaughtPageError: snapshots.hasUncaughtPageError,
      queuedAt: snapshots.queuedAt,
      startedAt: snapshots.startedAt,
      completedAt: snapshots.completedAt,
      captureDurationMs: snapshots.captureDurationMs,
      status: displayStatusExpr,
      statusPriority: statusPriorityExpr,
      diffId: snapshotDiff.id,
      diffImagePath: snapshotDiff.diffImagePath,
      baselineDiffImagePath: snapshotDiff.baselineDiffImagePath,
      diffPercent: snapshotDiff.diffPercent,
      isFlaky,
      isNew: isNewInBuild(filters.buildId),
    })
    .from(snapshots)
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(and(listWhere(filters), cursor ? getCursorFilter(cursor, order) : undefined))
    .orderBy(...getOrderBy(order))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows.at(-1);

  return {
    snapshots: pageRows,
    nextCursor:
      hasMore && lastRow
        ? {
            ...(sort === "status" && { statusPriority: lastRow.statusPriority }),
            ...(sort === "duration" && { captureDurationMs: lastRow.captureDurationMs }),
            targetTitle: lastRow.targetTitle,
            targetName: lastRow.targetName,
            browser: lastRow.browser,
            viewportWidth: lastRow.viewportWidth,
            id: lastRow.id,
          }
        : null,
  };
};

export const count = async (filters: ListFilters = {}) => {
  const [result] = await db
    .select({ count: countRows() })
    .from(snapshots)
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(listWhere(filters));
  return result?.count ?? 0;
};

const throughputStatusExpr = sql<SnapshotThroughputStatus>`case
  when ${displayStatusExpr} in ('approved', 'rejected') then 'needs_review'
  else ${displayStatusExpr}
end`;

export const countCapturedByStatus = (buildId: string, tx: DbClient = db) =>
  tx
    .select({ status: throughputStatusExpr, count: countRows() })
    .from(snapshots)
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(and(eq(snapshots.buildId, buildId), inArray(snapshots.status, ["success", "error"])))
    .groupBy(throughputStatusExpr);

const latestMainBuild = db
  .select({ id: builds.id, createdAt: builds.createdAt })
  .from(builds)
  .where(
    and(
      eq(builds.projectId, projects.id),
      eq(builds.branch, projects.gitMainBranch),
      inArray(builds.processingStatus, ["success", "error"]),
      exists(
        db.select({ id: snapshots.id }).from(snapshots).where(eq(snapshots.buildId, builds.id)),
      ),
    ),
  )
  .orderBy(desc(builds.createdAt), desc(builds.id))
  .limit(1)
  .as("latest_main_build");

const hasCaptureDuration = and(
  isNotNull(snapshots.captureDurationMs),
  eq(snapshots.hasRenderError, false),
);

const selectSlowestInLatestMainBuild = (limit: number) =>
  db
    .select()
    .from(snapshots)
    .where(and(eq(snapshots.buildId, latestMainBuild.id), hasCaptureDuration))
    .orderBy(desc(snapshots.captureDurationMs))
    .limit(limit)
    .as("slowest");

const selectRecentMainBuilds = (limit: number) =>
  db
    .select({ id: builds.id, createdAt: builds.createdAt })
    .from(builds)
    .where(
      and(
        eq(builds.projectId, projects.id),
        eq(builds.branch, projects.gitMainBranch),
        lte(builds.createdAt, latestMainBuild.createdAt),
      ),
    )
    .orderBy(desc(builds.createdAt), desc(builds.id))
    .limit(limit)
    .as("recent_main_builds");

export type FindSlowestOptions = {
  organizationId: string;
  limit: number;
  recentBuildLimit: number;
};

export const findSlowest = ({ organizationId, limit, recentBuildLimit }: FindSlowestOptions) => {
  const slowest = selectSlowestInLatestMainBuild(limit);
  const recentMainBuilds = selectRecentMainBuilds(recentBuildLimit);
  const recentCaptureDurations = db
    .select({ captureDurationMs: snapshots.captureDurationMs })
    .from(recentMainBuilds)
    .innerJoin(snapshots, eq(snapshots.buildId, recentMainBuilds.id))
    .where(
      and(
        eq(snapshots.browser, slowest.browser),
        eq(snapshots.viewportWidth, slowest.viewportWidth),
        eq(snapshots.viewportHeight, slowest.viewportHeight),
        eq(snapshots.targetId, slowest.targetId),
        hasCaptureDuration,
      ),
    )
    .orderBy(asc(recentMainBuilds.createdAt), asc(recentMainBuilds.id));

  return db
    .select({
      id: slowest.id,
      buildId: slowest.buildId,
      projectId: projects.id,
      projectName: projects.name,
      targetTitle: slowest.targetTitle,
      targetName: slowest.targetName,
      browser: slowest.browser,
      viewportWidth: slowest.viewportWidth,
      viewportName: slowest.viewportName,
      captureDurationMs: sql<number>`${slowest.captureDurationMs}`,
      recentCaptureDurationsMs: sql<number[]>`array(${recentCaptureDurations})`,
    })
    .from(projects)
    .innerJoinLateral(latestMainBuild, sql`true`)
    .innerJoinLateral(slowest, sql`true`)
    .where(eq(projects.organizationId, organizationId))
    .orderBy(desc(slowest.captureDurationMs), asc(slowest.id))
    .limit(limit);
};

export type SnapshotHistoryCursor = {
  createdAt: string;
  buildId: string;
  direction: "next" | "previous";
};

export type FindHistoryOptions = {
  projectId: string;
  branch: string;
  browser: string;
  viewportWidth: number;
  viewportHeight: number;
  targetId: string;
  limit: number;
  cursor: SnapshotHistoryCursor & { inclusive?: boolean };
};

type HistoryBuildKey = Pick<SnapshotHistoryCursor, "createdAt" | "buildId">;

const historyBuildComparison = (
  operator: "<" | "<=" | ">",
  { createdAt, buildId }: HistoryBuildKey,
) =>
  sql`(${builds.createdAt}, ${builds.id}) ${sql.raw(operator)} (${createdAt}::timestamp, ${buildId}::uuid)`;

const getHistoryCursorOperator = ({
  direction,
  inclusive,
}: NonNullable<FindHistoryOptions["cursor"]>): "<" | "<=" | ">" => {
  if (direction === "previous") {
    return ">";
  }

  return inclusive ? "<=" : "<";
};

const getHistoryOrder = (cursor: FindHistoryOptions["cursor"] | undefined) =>
  cursor?.direction === "previous" ? asc : desc;

type HistorySnapshotKey = Pick<
  FindHistoryOptions,
  "browser" | "viewportWidth" | "viewportHeight" | "targetId"
>;

const matchesHistorySnapshot = ({
  browser,
  viewportWidth,
  viewportHeight,
  targetId,
}: HistorySnapshotKey) =>
  and(
    eq(snapshots.browser, browser),
    eq(snapshots.viewportWidth, viewportWidth),
    eq(snapshots.viewportHeight, viewportHeight),
    eq(snapshots.targetId, targetId),
  );

export const findHistory = async ({
  projectId,
  branch,
  browser,
  viewportWidth,
  viewportHeight,
  targetId,
  limit,
  cursor,
}: FindHistoryOptions) => {
  const matchesStory = and(
    eq(builds.projectId, projectId),
    eq(builds.branch, branch),
    eq(snapshots.browser, browser),
    eq(snapshots.viewportWidth, viewportWidth),
    eq(snapshots.viewportHeight, viewportHeight),
    eq(snapshots.targetId, targetId),
  );

  const hasNewerStory = async (key: HistoryBuildKey) => {
    const [row] = await db
      .select({ id: snapshots.id })
      .from(builds)
      .innerJoin(snapshots, eq(snapshots.buildId, builds.id))
      .where(and(matchesStory, historyBuildComparison(">", key)))
      .limit(1);
    return row !== undefined;
  };

  const rows = await db
    .select({
      id: snapshots.id,
      buildId: builds.id,
      buildName: builds.name,
      commitSha: builds.commitSha,
      createdAt: builds.createdAt,
      status: displayStatusExpr,
      diffPercent: snapshotDiff.diffPercent,
      variantId: snapshots.variantId,
      imagePath: snapshots.imagePath,
      hasUncaughtPageError: snapshots.hasUncaughtPageError,
      isNew,
    })
    .from(builds)
    .innerJoin(snapshots, eq(snapshots.buildId, builds.id))
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(and(matchesStory, historyBuildComparison(getHistoryCursorOperator(cursor), cursor)))
    .orderBy(
      ...(cursor.direction === "previous"
        ? [asc(builds.createdAt), asc(builds.id)]
        : [desc(builds.createdAt), desc(builds.id)]),
    )
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;

  if (cursor.direction === "previous") {
    pageRows.reverse();
  }

  const newest = pageRows.at(0);
  const oldest = pageRows.at(-1);

  const toCursor = (key: HistoryBuildKey, direction: SnapshotHistoryCursor["direction"]) => ({
    createdAt: key.createdAt,
    buildId: key.buildId,
    direction,
  });

  if (cursor.direction === "previous") {
    return {
      snapshots: pageRows,
      nextCursor: toCursor(oldest ?? cursor, "next"),
      previousCursor: hasMore ? toCursor(newest ?? cursor, "previous") : null,
    };
  }

  const hasNewer = cursor.inclusive ? await hasNewerStory(newest ?? cursor) : true;

  return {
    snapshots: pageRows,
    nextCursor: hasMore && oldest ? toCursor(oldest, "next") : null,
    previousCursor: hasNewer ? toCursor(newest ?? cursor, "previous") : null,
  };
};

export type FindHistoryAroundOptions = Omit<FindHistoryOptions, "cursor"> & {
  anchor: HistoryBuildKey;
};

export const findHistoryAround = async ({
  anchor,
  limit,
  ...options
}: FindHistoryAroundOptions) => {
  const newerLimit = Math.floor(limit / 2);

  const [newer, older] = await Promise.all([
    findHistory({ ...options, limit: newerLimit, cursor: { ...anchor, direction: "previous" } }),
    findHistory({
      ...options,
      limit: limit - newerLimit,
      cursor: { ...anchor, direction: "next", inclusive: true },
    }),
  ]);

  return {
    snapshots: [...newer.snapshots, ...older.snapshots],
    nextCursor: older.nextCursor,
    previousCursor: newer.previousCursor,
  };
};

type HistoryStatus = Exclude<
  SnapshotDisplayStatus,
  "canceled" | "skipped" | "queued" | "processing"
>;

const hasHistoryStatus = and(
  ne(snapshots.status, "skipped"),
  or(
    eq(snapshots.status, "error"),
    eq(snapshots.hasRenderError, true),
    and(
      eq(snapshots.status, "success"),
      inArray(snapshotDiff.processingStatus, ["success", "error"]),
    ),
  ),
);

type SelectRecentBuildsOptions = Pick<FindHistoryOptions, "projectId"> & {
  buildLimit: number;
  cursor?: FindHistoryOptions["cursor"];
};

const selectRecentBuilds = ({ projectId, buildLimit, cursor }: SelectRecentBuildsOptions) => {
  const order = getHistoryOrder(cursor);

  return db
    .select({
      id: builds.id,
      name: builds.name,
      commitSha: builds.commitSha,
      branch: builds.branch,
      createdAt: builds.createdAt,
    })
    .from(builds)
    .where(
      and(
        eq(builds.projectId, projectId),
        cursor ? historyBuildComparison(getHistoryCursorOperator(cursor), cursor) : undefined,
      ),
    )
    .orderBy(order(builds.createdAt), order(builds.id))
    .limit(buildLimit)
    .as("recent_builds");
};

export type FindStatusHistoryOptions = HistorySnapshotKey &
  SelectRecentBuildsOptions & { limit: number };

export const findStatusHistory = ({
  projectId,
  buildLimit,
  cursor,
  limit,
  ...snapshotKey
}: FindStatusHistoryOptions) => {
  const order = getHistoryOrder(cursor);
  const recentBuilds = selectRecentBuilds({ projectId, buildLimit, cursor });

  return db
    .select({
      id: snapshots.id,
      buildId: recentBuilds.id,
      buildName: recentBuilds.name,
      commitSha: recentBuilds.commitSha,
      branch: recentBuilds.branch,
      createdAt: recentBuilds.createdAt,
      status: sql<HistoryStatus>`${displayStatusExpr}`,
    })
    .from(recentBuilds)
    .innerJoin(snapshots, eq(snapshots.buildId, recentBuilds.id))
    .leftJoinLateral(snapshotDiff, sql`true`)
    .where(and(matchesHistorySnapshot(snapshotKey), hasHistoryStatus))
    .orderBy(order(recentBuilds.createdAt), order(recentBuilds.id))
    .limit(limit);
};

type GetRangeAroundOptions = {
  newer: unknown[];
  older: unknown[];
  limit: number;
};

const getRangeAround = ({ newer, older, limit }: GetRangeAroundOptions): [number, number] => {
  const isAmongNewest = newer.length < limit;

  if (isAmongNewest) {
    return [0, limit];
  }

  const start = Math.min(Math.floor(limit / 2), older.length);

  return [start, start + limit];
};

export type FindStatusHistoryAroundOptions = Omit<FindStatusHistoryOptions, "cursor"> & {
  anchor: HistoryBuildKey;
};

export const findStatusHistoryAround = async ({
  anchor,
  limit,
  ...options
}: FindStatusHistoryAroundOptions) => {
  const [newer, older] = await Promise.all([
    findStatusHistory({ ...options, limit, cursor: { ...anchor, direction: "previous" } }),
    findStatusHistory({
      ...options,
      limit,
      cursor: { ...anchor, direction: "next", inclusive: true },
    }),
  ]);

  return [...newer.reverse(), ...older].slice(...getRangeAround({ newer, older, limit }));
};

export type FindDurationHistoryOptions = FindStatusHistoryOptions & { mainBranch: string };

export const findDurationHistory = ({
  projectId,
  mainBranch,
  buildLimit,
  cursor,
  limit,
  ...snapshotKey
}: FindDurationHistoryOptions) => {
  const order = getHistoryOrder(cursor);
  const recentBuilds = selectRecentBuilds({ projectId, buildLimit, cursor });

  const durations = db
    .select({
      id: sql<string>`${snapshots.id}`.as("snapshot_id"),
      buildId: recentBuilds.id,
      buildName: recentBuilds.name,
      commitSha: recentBuilds.commitSha,
      createdAt: recentBuilds.createdAt,
      captureDurationMs: snapshots.captureDurationMs,
    })
    .from(recentBuilds)
    .innerJoin(snapshots, eq(snapshots.buildId, recentBuilds.id))
    .where(and(matchesHistorySnapshot(snapshotKey), hasCaptureDuration))
    .orderBy(order(recentBuilds.createdAt), order(recentBuilds.id))
    .limit(limit)
    .as("durations");

  const mainBuilds = db
    .select({ id: builds.id, createdAt: builds.createdAt })
    .from(builds)
    .where(
      and(
        eq(builds.projectId, projectId),
        eq(builds.branch, mainBranch),
        sql`(${builds.createdAt}, ${builds.id}) <= (${durations.createdAt}, ${durations.buildId})`,
      ),
    )
    .orderBy(desc(builds.createdAt), desc(builds.id))
    .limit(limit)
    .as("main_builds");

  const latestMedian = db
    .select({ captureDurationMs: buildMedianCaptureDurations.captureDurationMs })
    .from(mainBuilds)
    .innerJoin(
      buildMedianCaptureDurations,
      and(
        eq(buildMedianCaptureDurations.buildId, mainBuilds.id),
        eq(buildMedianCaptureDurations.browser, snapshotKey.browser),
        eq(buildMedianCaptureDurations.viewportWidth, snapshotKey.viewportWidth),
        eq(buildMedianCaptureDurations.viewportHeight, snapshotKey.viewportHeight),
      ),
    )
    .orderBy(desc(mainBuilds.createdAt), desc(mainBuilds.id))
    .limit(1)
    .as("latest_median");

  return db
    .select({
      id: durations.id,
      buildId: durations.buildId,
      buildName: durations.buildName,
      commitSha: durations.commitSha,
      createdAt: durations.createdAt,
      captureDurationMs: sql<number>`${durations.captureDurationMs}`,
      medianCaptureDurationMs: latestMedian.captureDurationMs,
    })
    .from(durations)
    .leftJoinLateral(latestMedian, sql`true`)
    .orderBy(order(durations.createdAt), order(durations.buildId));
};

export type FindDurationHistoryAroundOptions = Omit<FindDurationHistoryOptions, "cursor"> & {
  anchor: HistoryBuildKey;
};

export const findDurationHistoryAround = async ({
  anchor,
  limit,
  ...options
}: FindDurationHistoryAroundOptions) => {
  const [newer, older] = await Promise.all([
    findDurationHistory({ ...options, limit, cursor: { ...anchor, direction: "previous" } }),
    findDurationHistory({
      ...options,
      limit,
      cursor: { ...anchor, direction: "next", inclusive: true },
    }),
  ]);

  return [...newer.reverse(), ...older].slice(...getRangeAround({ newer, older, limit }));
};

export type SnapshotDbSchema = Awaited<ReturnType<typeof findByBuild>>[number];
