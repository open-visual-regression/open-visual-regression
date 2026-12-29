import { and, asc, eq, exists, inArray, ne } from "drizzle-orm";

import { db, type DbClient } from "../db";
import { builds, snapshots, stackedBuilds, type StackedBuildFallbackReason } from "../schema";

type CreateInput = typeof stackedBuilds.$inferInsert & { tx?: DbClient };

export const create = async ({ tx = db, ...values }: CreateInput) => {
  const [stackedBuild] = await tx.insert(stackedBuilds).values(values).returning();
  return stackedBuild;
};

export const findByBuild = (buildId: string) =>
  db.query.stackedBuilds.findFirst({
    where: (stackedBuilds, { eq }) => eq(stackedBuilds.buildId, buildId),
  });

export type StackedBuildDbSchema = NonNullable<Awaited<ReturnType<typeof findByBuild>>>;

export type ParentBuildChoice =
  | { parentBuildId: string }
  | { fallbackReason: StackedBuildFallbackReason };

/** Null when the build had already stopped waiting. */
export const markReleasing = async (
  buildId: string,
  choice: ParentBuildChoice,
  tx: DbClient = db,
) => {
  const [stackedBuild] = await tx
    .update(stackedBuilds)
    .set({ status: "releasing", ...choice })
    .where(and(eq(stackedBuilds.buildId, buildId), eq(stackedBuilds.status, "waiting")))
    .returning();
  return stackedBuild ?? null;
};

export const markResolved = async (buildId: string): Promise<void> => {
  await db
    .update(stackedBuilds)
    .set({ status: "resolved" })
    .where(eq(stackedBuilds.buildId, buildId));
};

export const isSnapshotWaiting = async (snapshotId: string): Promise<boolean> => {
  const [row] = await db
    .select({ buildId: stackedBuilds.buildId })
    .from(stackedBuilds)
    .innerJoin(snapshots, eq(snapshots.buildId, stackedBuilds.buildId))
    .where(and(eq(snapshots.id, snapshotId), eq(stackedBuilds.status, "waiting")));

  return row !== undefined;
};

/** Oldest first. Leaves out builds whose snapshots aren't created yet. */
export const findUnresolved = () =>
  db
    .select({
      id: builds.id,
      projectId: builds.projectId,
      branch: builds.branch,
      commitSha: builds.commitSha,
      baseBranch: stackedBuilds.baseBranch,
      baseCommitShas: stackedBuilds.baseCommitShas,
      status: stackedBuilds.status,
      createdAt: builds.createdAt,
    })
    .from(stackedBuilds)
    .innerJoin(builds, eq(builds.id, stackedBuilds.buildId))
    .where(
      and(
        inArray(builds.processingStatus, ["queued", "processing"]),
        ne(stackedBuilds.status, "resolved"),
        exists(
          db.select({ id: snapshots.id }).from(snapshots).where(eq(snapshots.buildId, builds.id)),
        ),
      ),
    )
    .orderBy(asc(builds.createdAt), asc(builds.id));

export type UnresolvedStackedBuild = Awaited<ReturnType<typeof findUnresolved>>[number];
