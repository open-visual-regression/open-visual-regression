"use client";

import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/lib/orpc/client";

import { StackedBarChartCardSkeleton } from "./StackedBarChartCard";
import { ThroughputCard } from "./ThroughputCard";

export const BuildThroughputCard = () => {
  const { data, isError } = useQuery(orpc.builds.getThroughput.queryOptions());

  if (isError) {
    return null;
  }

  if (!data) {
    return <StackedBarChartCardSkeleton />;
  }

  return <ThroughputCard title="builds published" buckets={data.buckets} />;
};
