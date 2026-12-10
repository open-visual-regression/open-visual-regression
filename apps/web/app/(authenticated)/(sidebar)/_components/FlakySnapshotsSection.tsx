"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import {
  SnapshotCarousel,
  SnapshotCarouselSkeleton,
} from "@/lib/components/snapshot-carousel/SnapshotCarousel";
import { SnapshotCard, SnapshotCardSkeleton } from "@/lib/components/snapshot-grid/SnapshotCard";
import { orpc } from "@/lib/orpc/client";
import { flaggedSnapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";

export const FlakySnapshotsSection = () => {
  const { data, isPending, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery(
    orpc.snapshots.list.infiniteOptions(flaggedSnapshotsListInfiniteOptions("flaky")),
  );

  const skeleton = <SnapshotCardSkeleton showProject />;

  if (isPending) {
    return <SnapshotCarouselSkeleton skeleton={skeleton} />;
  }

  const snapshots = data?.pages.flatMap((page) => page.snapshots) ?? [];

  return (
    <SnapshotCarousel
      heading="flaky snapshots"
      items={snapshots}
      getKey={(snapshot) => snapshot.id}
      renderItem={(snapshot) => <SnapshotCard snapshot={snapshot} showProject />}
      skeleton={skeleton}
      emptyMessage="no flaky snapshots"
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      onLoadMore={fetchNextPage}
    />
  );
};
