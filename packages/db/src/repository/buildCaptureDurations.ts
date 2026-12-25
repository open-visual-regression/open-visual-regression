import { and, count, eq, isNotNull, sql } from "drizzle-orm";

import { type DbClient } from "../db";
import { buildCaptureDurations, builds, projects, snapshots } from "../schema";
import { addCounts, type DurationCount } from "./dailyCaptureDurations";

const roundedDurationMs = sql<number>`round(
  greatest(${snapshots.captureDurationMs}, 1)::numeric,
  1 - floor(log(greatest(${snapshots.captureDurationMs}, 1)))::integer
)::integer`;

const toCountsByDuration = (counts: DurationCount[]) =>
  new Map(counts.map(({ durationMs, count }) => [durationMs, count]));

const getChanges = (previous: DurationCount[], current: DurationCount[]): DurationCount[] => {
  const previousCounts = toCountsByDuration(previous);
  const currentCounts = toCountsByDuration(current);

  return [...new Set([...previousCounts.keys(), ...currentCounts.keys()])]
    .map((durationMs) => ({
      durationMs,
      count: (currentCounts.get(durationMs) ?? 0) - (previousCounts.get(durationMs) ?? 0),
    }))
    .filter(({ count }) => count !== 0);
};

export const replaceForBuild = async (buildId: string, tx: DbClient) => {
  const current = await tx
    .select({ durationMs: roundedDurationMs, count: count() })
    .from(snapshots)
    .where(
      and(
        eq(snapshots.buildId, buildId),
        isNotNull(snapshots.captureDurationMs),
        eq(snapshots.hasRenderError, false),
      ),
    )
    .groupBy(roundedDurationMs);

  const previous = await tx
    .delete(buildCaptureDurations)
    .where(eq(buildCaptureDurations.buildId, buildId))
    .returning({
      durationMs: buildCaptureDurations.durationMs,
      count: buildCaptureDurations.count,
    });

  if (current.length > 0) {
    await tx.insert(buildCaptureDurations).values(current.map((row) => ({ buildId, ...row })));
  }

  const [build] = await tx
    .select({
      organizationId: projects.organizationId,
      day: sql<string>`${builds.createdAt}::date`,
    })
    .from(builds)
    .innerJoin(projects, eq(projects.id, builds.projectId))
    .where(eq(builds.id, buildId));

  if (build) {
    await addCounts({ ...build, counts: getChanges(previous, current) }, tx);
  }
};
