import { and, asc, eq, exists, gt, inArray, ne, not, notExists, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db, type DbClient } from "../db";
import { toInsertBatches } from "../insertBatches";
import {
  builds,
  diffs,
  snapshots,
  type DiffProcessingStatus,
  type DiffReviewStatus,
} from "../schema";

export const create = async (values: typeof diffs.$inferInsert) => {
  const [diff] = await db.insert(diffs).values(values).returning();
  return diff;
};

type CreateManyInput = { values: (typeof diffs.$inferInsert)[]; tx?: DbClient };

export const createMany = async ({ values, tx = db }: CreateManyInput) => {
  const created: (typeof diffs.$inferSelect)[] = [];

  for (const batch of toInsertBatches(values)) {
    created.push(...(await tx.insert(diffs).values(batch).onConflictDoNothing().returning()));
  }

  return created;
};

export const findById = (id: string) =>
  db.query.diffs.findFirst({ where: (diffs, { eq }) => eq(diffs.id, id) });

export const findBySnapshot = (snapshotId: string) =>
  db.query.diffs.findFirst({ where: (diffs, { eq }) => eq(diffs.snapshotId, snapshotId) });

export const findBySnapshotWithBaseline = async (snapshotId: string) => {
  const baselineSnapshots = alias(snapshots, "baseline_snapshots");

  const [row] = await db
    .select({ diff: diffs, baselineSnapshot: baselineSnapshots })
    .from(diffs)
    .innerJoin(snapshots, eq(snapshots.id, diffs.snapshotId))
    .leftJoin(
      baselineSnapshots,
      eq(
        baselineSnapshots.id,
        // Snapshots compared before they recorded their baseline only have it on their diff.
        sql`coalesce(${snapshots.baselineSnapshotId}, ${diffs.baselineSnapshotId})`,
      ),
    )
    .where(eq(diffs.snapshotId, snapshotId));

  return row;
};

type FindByBuildOptions = {
  processingStatus?: DiffProcessingStatus;
};

export const findByBuild = async (buildId: string, opts: FindByBuildOptions = {}) => {
  const rows = await db
    .select({ diff: diffs, diffThreshold: snapshots.diffThreshold })
    .from(diffs)
    .innerJoin(snapshots, eq(diffs.snapshotId, snapshots.id))
    .where(
      and(
        eq(snapshots.buildId, buildId),
        opts.processingStatus ? eq(diffs.processingStatus, opts.processingStatus) : undefined,
      ),
    );

  return rows.map((row) => ({ ...row.diff, diffThreshold: row.diffThreshold }));
};

export const updateProcessingStatus = async (
  id: string,
  processingStatus: DiffProcessingStatus,
) => {
  const [diff] = await db
    .update(diffs)
    .set({ processingStatus })
    .where(and(eq(diffs.id, id), ne(diffs.processingStatus, "canceled")))
    .returning();
  return diff;
};

type UpdateResultInput = {
  processingStatus: DiffProcessingStatus;
  reviewStatus: DiffReviewStatus;
  diffImagePath?: string | null;
  baselineDiffImagePath?: string | null;
  pixelDiffCount?: number;
  diffPercent?: number;
};

export const updateResult = async (id: string, result: UpdateResultInput, tx: DbClient = db) => {
  const [diff] = await tx.update(diffs).set(result).where(eq(diffs.id, id)).returning();
  return diff;
};

export const updateReviewStatus = async (id: string, reviewStatus: DiffReviewStatus) => {
  const [diff] = await db.update(diffs).set({ reviewStatus }).where(eq(diffs.id, id)).returning();
  return diff;
};

export const updateReviewStatusMany = async (ids: string[], reviewStatus: DiffReviewStatus) => {
  if (ids.length === 0) {
    return [];
  }

  return db.update(diffs).set({ reviewStatus }).where(inArray(diffs.id, ids)).returning();
};

export const removeBySnapshot = async (snapshotId: string, tx: DbClient = db): Promise<void> => {
  await tx.delete(diffs).where(eq(diffs.snapshotId, snapshotId));
};

export const lockBySnapshot = async (snapshotId: string, tx: DbClient) => {
  const [diff] = await tx
    .select({ id: diffs.id })
    .from(diffs)
    .where(eq(diffs.snapshotId, snapshotId))
    .for("update");
  return diff;
};

export const findChangedSnapshotIds = async (buildId: string): Promise<string[]> => {
  const rows = await db
    .select({ snapshotId: diffs.snapshotId })
    .from(diffs)
    .innerJoin(snapshots, eq(diffs.snapshotId, snapshots.id))
    .where(
      and(
        eq(snapshots.buildId, buildId),
        eq(diffs.processingStatus, "success"),
        gt(diffs.diffPercent, snapshots.diffThreshold),
      ),
    );
  return rows.map(({ snapshotId }) => snapshotId);
};

export const findPendingIds = async (buildId: string, tx: DbClient = db): Promise<string[]> => {
  const rows = await tx
    .select({ id: diffs.id })
    .from(diffs)
    .innerJoin(snapshots, eq(diffs.snapshotId, snapshots.id))
    .where(and(eq(snapshots.buildId, buildId), eq(diffs.processingStatus, "pending")));

  return rows.map((row) => row.id);
};

export const findPending = (buildId: string) =>
  db
    .select({ diffId: diffs.id, snapshotId: diffs.snapshotId })
    .from(diffs)
    .innerJoin(snapshots, eq(diffs.snapshotId, snapshots.id))
    .where(and(eq(snapshots.buildId, buildId), eq(diffs.processingStatus, "pending")))
    .orderBy(asc(diffs.id));

export const markPendingAs = async (
  buildId: string,
  status: DiffProcessingStatus,
  tx: DbClient = db,
): Promise<string[]> => {
  const ids = await findPendingIds(buildId, tx);
  if (ids.length === 0) {
    return ids;
  }

  await tx.update(diffs).set({ processingStatus: status }).where(inArray(diffs.id, ids));
  return ids;
};

const capturedSnapshotsOf = (buildId: string) =>
  and(eq(snapshots.buildId, buildId), ne(snapshots.status, "skipped"));

const hasNoFinishedDiff = notExists(
  db
    .select({ one: sql`1` })
    .from(diffs)
    .where(and(eq(diffs.snapshotId, snapshots.id), ne(diffs.processingStatus, "pending"))),
);

// Captured snapshots still waiting on a capture or a diff. The first check hits a partial index.
// Both only read the build's own snapshots, because other builds can have many pending diffs.
const pendingSnapshotsOf = (buildId: string) =>
  or(
    exists(
      db
        .select({ one: sql`1` })
        .from(snapshots)
        .where(
          and(
            eq(snapshots.buildId, buildId),
            inArray(snapshots.status, ["queued", "processing"]),
            hasNoFinishedDiff,
          ),
        ),
    ),
    exists(
      db
        .select({ one: sql`1` })
        .from(snapshots)
        .where(and(capturedSnapshotsOf(buildId), hasNoFinishedDiff)),
    ),
  )!;

export const hasAllDoneForBuild = async (buildId: string) => {
  const [row] = await db
    .select({ id: builds.id })
    .from(builds)
    .where(
      and(
        eq(builds.id, buildId),
        exists(
          db
            .select({ one: sql`1` })
            .from(snapshots)
            .where(capturedSnapshotsOf(buildId)),
        ),
        not(pendingSnapshotsOf(buildId)),
      ),
    );

  return row !== undefined;
};

export const hasPendingForBuild = async (buildId: string): Promise<boolean> => {
  const [row] = await db
    .select({ id: builds.id })
    .from(builds)
    .where(and(eq(builds.id, buildId), pendingSnapshotsOf(buildId)));

  return row !== undefined;
};

export type DiffDbSchema = Awaited<ReturnType<typeof findById>>;
