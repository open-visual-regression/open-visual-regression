import { and, eq, gte, sum } from "drizzle-orm";

import { db, type DbClient } from "../db";
import { builds, buildSnapshotCounts, projects } from "../schema";
import { type TimeBuckets, timeBucket } from "../timeBucket";
import { replaceForBuild } from "./buildCaptureDurations";
import { countCapturedByStatus } from "./snapshots";

export const refresh = (buildId: string, client: DbClient = db): Promise<void> =>
  client.transaction(async (tx) => {
    await tx
      .select({ id: builds.id })
      .from(builds)
      .where(eq(builds.id, buildId))
      .for("no key update");

    const counts = await countCapturedByStatus(buildId, tx);

    await tx.delete(buildSnapshotCounts).where(eq(buildSnapshotCounts.buildId, buildId));

    if (counts.length > 0) {
      await tx.insert(buildSnapshotCounts).values(counts.map((row) => ({ buildId, ...row })));
    }

    await replaceForBuild(buildId, tx);
  });

export const findByBuild = (buildId: string) =>
  db.query.buildSnapshotCounts.findMany({
    columns: { status: true, count: true },
    where: (buildSnapshotCounts, { eq }) => eq(buildSnapshotCounts.buildId, buildId),
    orderBy: (buildSnapshotCounts, { asc }) => asc(buildSnapshotCounts.status),
  });

type SumByStatusInput = {
  organizationId: string;
  buckets: TimeBuckets;
};

export const sumByStatus = ({ organizationId, buckets }: SumByStatusInput) => {
  const startsAt = timeBucket(builds.createdAt, buckets);

  return db
    .select({
      startsAt,
      status: buildSnapshotCounts.status,
      count: sum(buildSnapshotCounts.count).mapWith(Number),
    })
    .from(buildSnapshotCounts)
    .innerJoin(builds, eq(builds.id, buildSnapshotCounts.buildId))
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .where(and(eq(projects.organizationId, organizationId), gte(builds.createdAt, buckets.since)))
    .groupBy(startsAt, buildSnapshotCounts.status);
};
