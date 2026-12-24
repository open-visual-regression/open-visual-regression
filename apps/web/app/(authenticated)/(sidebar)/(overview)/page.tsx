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
import { OverviewStats } from "../_components/OverviewStats";
import { WarningSnapshotsSection } from "../_components/WarningSnapshotsSection";

export default async function OverviewPage() {
  await connection();

  const queryClient = getQueryClient();

  await Promise.all([
    queryClient.query(orpcServer.stats.getPastDay.queryOptions()).catch(noop),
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
    <HydrationBoundary state={dehydrate(queryClient)}>
      <OverviewPageShell
        heading={
          <Typography variant="h1" as="h1">
            overview
          </Typography>
        }
        stats={<OverviewStats />}
        links={<OverviewButtonLinksList />}
        carousels={
          <>
            <FlakySnapshotsSection />
            <WarningSnapshotsSection />
          </>
        }
      />
    </HydrationBoundary>
  );
}
