"use client";

import { useQuery } from "@tanstack/react-query";

import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";

import { orpc } from "@/lib/orpc/client";
import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";

import { SnapshotCode, SnapshotCodeSkeleton } from "./SnapshotCode";

type SnapshotSidebarCodeContentProps = {
  snapshot: Pick<SnapshotSchema, "id" | "fileUrl">;
};

export const SnapshotSidebarCodeContent = ({ snapshot }: SnapshotSidebarCodeContentProps) => {
  const { sidebarOpen } = useSnapshotPreferences();
  const { data, isPending } = useQuery({
    ...orpc.snapshots.getCode.queryOptions({ input: { snapshotId: snapshot.id } }),
    enabled: sidebarOpen,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col px-3 pb-3">
      {isPending ? (
        <SnapshotCodeSkeleton />
      ) : (
        <SnapshotCode code={data?.code ?? null} fileUrl={snapshot.fileUrl} />
      )}
    </div>
  );
};
