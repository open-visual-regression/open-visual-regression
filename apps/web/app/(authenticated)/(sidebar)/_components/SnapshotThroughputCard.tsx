"use client";

import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/lib/orpc/client";

import { StackedBarChartCardSkeleton } from "./StackedBarChartCard";
import { ThroughputCard } from "./ThroughputCard";

export const SnapshotThroughputCard = () => {
  const { data, isError } = useQuery(orpc.snapshots.getThroughput.queryOptions());

  if (isError) {
    return null;
  }

  if (!data) {
    return <StackedBarChartCardSkeleton />;
  }

  return <ThroughputCard title="snapshots processed" buckets={data.buckets} />;
};
