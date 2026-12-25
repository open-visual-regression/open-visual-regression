import { and, eq, gt, gte, sql, sum } from "drizzle-orm";

import { db, type DbClient } from "../db";
import { dailyCaptureDurations } from "../schema";

export type DurationCount = {
  durationMs: number;
  count: number;
};

type AddCountsInput = {
  organizationId: string;
  day: string;
  counts: DurationCount[];
};

export const addCounts = async (
  { organizationId, day, counts }: AddCountsInput,
  tx: DbClient = db,
) => {
  if (counts.length === 0) {
    return;
  }

  const sorted = [...counts].sort((a, b) => a.durationMs - b.durationMs);

  await tx
    .insert(dailyCaptureDurations)
    .values(sorted.map((row) => ({ organizationId, day, ...row })))
    .onConflictDoUpdate({
      target: [
        dailyCaptureDurations.organizationId,
        dailyCaptureDurations.day,
        dailyCaptureDurations.durationMs,
      ],
      set: { count: sql`${dailyCaptureDurations.count} + excluded.count` },
    });
};

type FindPercentilesInput = {
  organizationId: string;
  since: string;
};

export const findPercentiles = ({ organizationId, since }: FindPercentilesInput) => {
  const { day, durationMs, count } = dailyCaptureDurations;
  const durations = db.$with("durations").as(
    db
      .select({ day, durationMs, count: sum(count).as("total_count") })
      .from(dailyCaptureDurations)
      .where(
        and(
          eq(dailyCaptureDurations.organizationId, organizationId),
          gte(day, since),
          gt(count, 0),
        ),
      )
      .groupBy(sql`grouping sets ((${day}, ${durationMs}), (${durationMs}))`),
  );
  const ranked = db.$with("ranked").as(
    db
      .select({
        day: durations.day,
        durationMs: durations.durationMs,
        rank: sql`sum(${durations.count}) over (partition by ${durations.day} order by ${durations.durationMs})`.as(
          "rank",
        ),
        total: sql`sum(${durations.count}) over (partition by ${durations.day})`.as("total"),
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
      day: sql<string | null>`${ranked.day}`,
      p50: percentile(0.5),
      p90: percentile(0.9),
      p99: percentile(0.99),
    })
    .from(ranked)
    .groupBy(ranked.day);
};
