import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { connection } from "next/server";

import { Typography } from "@ovr/ui/components/typography";

import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";
import { flakySnapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";

import { FlakySnapshotsSection } from "../_components/FlakySnapshotsSection";
import { OverviewButtonLinksList } from "../_components/OverviewButtonLinksList";
import { OverviewPageShell } from "../_components/OverviewPageShell";

export default async function OverviewPage() {
  await connection();

  const queryClient = getQueryClient();

  await queryClient.prefetchInfiniteQuery(
    orpcServer.snapshots.listFlaky.infiniteOptions(flakySnapshotsListInfiniteOptions()),
  );

  return (
    <OverviewPageShell
      heading={
        <Typography variant="h1" as="h1">
          overview
        </Typography>
      }
      links={<OverviewButtonLinksList />}
      carousels={
        <HydrationBoundary state={dehydrate(queryClient)}>
          <FlakySnapshotsSection />
        </HydrationBoundary>
      }
    />
  );
}
