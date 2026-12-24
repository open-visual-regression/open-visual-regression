"use client";

import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/lib/orpc/client";

import { OverviewStatCard, OverviewStatCardSkeleton } from "./OverviewStatCard";

const STATS_GRID_CLASS = "grid grid-cols-2 gap-3";

export const OverviewStatsSkeleton = () => (
  <div className={STATS_GRID_CLASS}>
    <OverviewStatCardSkeleton />
    <OverviewStatCardSkeleton />
  </div>
);

export const OverviewStats = () => {
  const { data, isError } = useQuery(orpc.stats.getPastDay.queryOptions());

  if (isError) {
    return null;
  }

  if (!data) {
    return <OverviewStatsSkeleton />;
  }

  return (
    <dl className={STATS_GRID_CLASS}>
      <OverviewStatCard label="builds published" period="past day" value={data.buildCount} />
      <OverviewStatCard label="snapshots processed" period="past day" value={data.snapshotCount} />
    </dl>
  );
};
