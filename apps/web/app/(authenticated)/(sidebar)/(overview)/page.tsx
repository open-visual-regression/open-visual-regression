import { dehydrate, HydrationBoundary, noop } from "@tanstack/react-query";
import { connection } from "next/server";

import { Typography } from "@ovr/ui/components/typography";

import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";
import {
  flakySnapshotsListInfiniteOptions,
  warningSnapshotsListInfiniteOptions,
} from "@/lib/orpc/snapshots-query";

import { FlakySnapshotsSection } from "../_components/FlakySnapshotsSection";
import { OverviewButtonLinksList } from "../_components/OverviewButtonLinksList";
import { OverviewPageShell } from "../_components/OverviewPageShell";
import { WarningSnapshotsSection } from "../_components/WarningSnapshotsSection";

export default async function OverviewPage() {
  await connection();

  const queryClient = getQueryClient();

  await Promise.all([
    queryClient
      .infiniteQuery(
        orpcServer.snapshots.listFlaky.infiniteOptions(flakySnapshotsListInfiniteOptions()),
      )
      .catch(noop),
    queryClient
      .infiniteQuery(
        orpcServer.snapshots.list.infiniteOptions(warningSnapshotsListInfiniteOptions()),
      )
      .catch(noop),
  ]);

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
          <WarningSnapshotsSection />
        </HydrationBoundary>
      }
    />
  );
}
