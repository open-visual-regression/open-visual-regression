import { and, count, eq, gte, isNotNull, sql, sum } from "drizzle-orm";

import { db, type DbClient } from "../db";
import { buildCaptureDurations, builds, projects, snapshots } from "../schema";
import { type TimeBuckets, timeBucket } from "../timeBucket";

const roundedDurationMs = sql<number>`round(
  greatest(${snapshots.captureDurationMs}, 1)::numeric,
  1 - floor(log(greatest(${snapshots.captureDurationMs}, 1)))::integer
)::integer`;

export const replaceForBuild = async (buildId: string, tx: DbClient) => {
  const durations = await tx
    .select({ durationMs: roundedDurationMs, count: count() })
    .from(snapshots)
    .where(and(eq(snapshots.buildId, buildId), isNotNull(snapshots.captureDurationMs)))
    .groupBy(roundedDurationMs);

  await tx.delete(buildCaptureDurations).where(eq(buildCaptureDurations.buildId, buildId));

  if (durations.length > 0) {
    await tx.insert(buildCaptureDurations).values(durations.map((row) => ({ buildId, ...row })));
  }
};

type FindPercentilesInput = {
  organizationId: string;
  buckets: TimeBuckets;
};

export const findPercentiles = ({ organizationId, buckets }: FindPercentilesInput) => {
  const startsAt = timeBucket(builds.createdAt, buckets);
  const durations = db.$with("durations").as(
    db
      .select({
        startsAt,
        durationMs: buildCaptureDurations.durationMs,
        count: sum(buildCaptureDurations.count).as("count"),
      })
      .from(buildCaptureDurations)
      .innerJoin(builds, eq(builds.id, buildCaptureDurations.buildId))
      .innerJoin(projects, eq(projects.id, builds.projectId))
      .where(and(eq(projects.organizationId, organizationId), gte(builds.createdAt, buckets.since)))
      .groupBy(startsAt, buildCaptureDurations.durationMs),
  );
  const ranked = db.$with("ranked").as(
    db
      .select({
        startsAt: durations.startsAt,
        durationMs: durations.durationMs,
        rank: sql`sum(${durations.count}) over (partition by ${durations.startsAt} order by ${durations.durationMs})`.as(
          "rank",
        ),
        total: sql`sum(${durations.count}) over (partition by ${durations.startsAt})`.as("total"),
      })
      .from(durations),
  );
  const percentile = (fraction: number) =>
    sql`min(${ranked.durationMs}) filter (where ${ranked.rank} >= ${ranked.total} * ${fraction}::numeric)`.mapWith(
      Number,
    );

  return db
    .with(durations, ranked)
    .select({
      startsAt: ranked.startsAt,
      p50: percentile(0.5),
      p90: percentile(0.9),
      p99: percentile(0.99),
    })
    .from(ranked)
    .groupBy(ranked.startsAt);
};
