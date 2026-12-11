"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { SnapshotCarousel } from "@/lib/components/snapshot-carousel/SnapshotCarousel";
import { SnapshotCard, SnapshotCardSkeleton } from "@/lib/components/snapshot-grid/SnapshotCard";
import { orpc } from "@/lib/orpc/client";
import { warningSnapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";

export const WarningSnapshotsSection = () => {
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery(
    orpc.snapshots.list.infiniteOptions(warningSnapshotsListInfiniteOptions()),
  );

  const snapshots = data?.pages.flatMap((page) => page.snapshots) ?? [];

  return (
    <SnapshotCarousel
      heading="snapshots with warnings"
      items={snapshots}
      getKey={(snapshot) => snapshot.id}
      renderItem={(snapshot) => <SnapshotCard snapshot={snapshot} showProject showStatus={false} />}
      skeleton={<SnapshotCardSkeleton showProject />}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      onLoadMore={fetchNextPage}
    />
  );
};
