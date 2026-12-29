"use client";

import { noop, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import type { SnapshotHistoryAlign } from "@ovr/api/contracts/snapshots";

import { orpc } from "./client";

type UseSnapshotInsightsPrefetchOptions = {
  snapshotId: string;
  align: SnapshotHistoryAlign;
};

export const useSnapshotInsightsPrefetch = ({
  snapshotId,
  align,
}: UseSnapshotInsightsPrefetchOptions): (() => void) => {
  const queryClient = useQueryClient();

  return useCallback(() => {
    queryClient
      .query(orpc.snapshots.getStatusHistory.queryOptions({ input: { snapshotId, align } }))
      .catch(noop);
  }, [queryClient, snapshotId, align]);
};
