import { and, eq, isNotNull, sql } from "drizzle-orm";

import { db } from "../db";
import { builds, buildMedianCaptureDurations, projects, snapshots } from "../schema";

const medianCaptureDurationMs = sql<number>`round(
  percentile_cont(0.5) within group (order by ${snapshots.captureDurationMs})
)::integer`;

export const refresh = (buildId: string): Promise<void> =>
  db.transaction(async (tx) => {
    await tx
      .select({ id: builds.id })
      .from(builds)
      .where(eq(builds.id, buildId))
      .for("no key update");

    await tx
      .delete(buildMedianCaptureDurations)
      .where(eq(buildMedianCaptureDurations.buildId, buildId));

    await tx.insert(buildMedianCaptureDurations).select(
      tx
        .select({
          buildId: snapshots.buildId,
          browser: snapshots.browser,
          viewportWidth: snapshots.viewportWidth,
          viewportHeight: snapshots.viewportHeight,
          captureDurationMs: medianCaptureDurationMs.as("capture_duration_ms"),
        })
        .from(snapshots)
        .innerJoin(builds, eq(builds.id, snapshots.buildId))
        .innerJoin(projects, eq(projects.id, builds.projectId))
        .where(
          and(
            eq(snapshots.buildId, buildId),
            eq(builds.branch, projects.gitMainBranch),
            isNotNull(snapshots.captureDurationMs),
            eq(snapshots.hasRenderError, false),
          ),
        )
        .groupBy(
          snapshots.buildId,
          snapshots.browser,
          snapshots.viewportWidth,
          snapshots.viewportHeight,
        ),
    );
  });

export const findByBuild = (buildId: string) =>
  db.query.buildMedianCaptureDurations.findMany({
    columns: { buildId: false },
    where: (buildMedianCaptureDurations, { eq }) =>
      eq(buildMedianCaptureDurations.buildId, buildId),
    orderBy: (buildMedianCaptureDurations, { asc }) => [
      asc(buildMedianCaptureDurations.browser),
      asc(buildMedianCaptureDurations.viewportWidth),
      asc(buildMedianCaptureDurations.viewportHeight),
    ],
  });
