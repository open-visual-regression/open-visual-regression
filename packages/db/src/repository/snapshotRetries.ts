import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import { db, type DbClient } from "../db";
import { toInsertBatches } from "../insertBatches";
import { builds, snapshotRetries, snapshots, type SnapshotRetryResult } from "../schema";
import { IN_PROGRESS_STATUSES } from "./builds";

export const FLAKY_RETRY_RESULTS: SnapshotRetryResult[] = ["flaked", "unstable"];

type CreateManyInput = { values: (typeof snapshotRetries.$inferInsert)[] };

/** Keeps the retry a snapshot already has. */
export const createMany = async ({ values }: CreateManyInput): Promise<void> => {
  for (const batch of toInsertBatches(values)) {
    await db.insert(snapshotRetries).values(batch).onConflictDoNothing();
  }
};

export const findBySnapshot = (snapshotId: string) =>
  db.query.snapshotRetries.findFirst({
    where: (snapshotRetries, { eq }) => eq(snapshotRetries.snapshotId, snapshotId),
  });

export type SnapshotRetryDbSchema = NonNullable<Awaited<ReturnType<typeof findBySnapshot>>>;

export const findUnresolved = (ids: string[]) =>
  db
    .select({ id: snapshotRetries.id, snapshot: snapshots })
    .from(snapshotRetries)
    .innerJoin(snapshots, eq(snapshots.id, snapshotRetries.snapshotId))
    .where(and(inArray(snapshotRetries.id, ids), isNull(snapshotRetries.result)))
    .orderBy(asc(snapshots.targetId), asc(snapshots.id));

export type UnresolvedRetryDbSchema = Awaited<ReturnType<typeof findUnresolved>>[number];

/** None once the build stops processing. */
export const findUnresolvedByBuild = (buildId: string) =>
  db
    .select({
      id: snapshotRetries.id,
      targetId: snapshots.targetId,
      browser: snapshots.browser,
      externalRequestAllowlist: snapshots.externalRequestAllowlist,
      deviceScaleFactor: snapshots.deviceScaleFactor,
    })
    .from(snapshotRetries)
    .innerJoin(snapshots, eq(snapshots.id, snapshotRetries.snapshotId))
    .innerJoin(builds, eq(builds.id, snapshots.buildId))
    .where(
      and(
        eq(builds.id, buildId),
        inArray(builds.processingStatus, IN_PROGRESS_STATUSES),
        isNull(snapshotRetries.result),
      ),
    )
    .orderBy(asc(snapshots.targetId), asc(snapshots.id));

type ResolveInput = { result: SnapshotRetryResult; imagePath: string | null };

/** Undefined when the retry was already resolved, or removed because the snapshot was rebuilt. */
export const resolve = async (id: string, values: ResolveInput, tx: DbClient) => {
  const [retry] = await tx
    .update(snapshotRetries)
    .set(values)
    .where(and(eq(snapshotRetries.id, id), isNull(snapshotRetries.result)))
    .returning();
  return retry;
};

export const failUnresolved = (ids: string[]) =>
  db
    .update(snapshotRetries)
    .set({ result: "failed" })
    .where(and(inArray(snapshotRetries.id, ids), isNull(snapshotRetries.result)))
    .returning();

export const removeBySnapshot = async (snapshotId: string, tx: DbClient = db): Promise<void> => {
  await tx.delete(snapshotRetries).where(eq(snapshotRetries.snapshotId, snapshotId));
};
