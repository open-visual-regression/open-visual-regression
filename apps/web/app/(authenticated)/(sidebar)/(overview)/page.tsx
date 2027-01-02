import { dehydrate, HydrationBoundary, noop } from "@tanstack/react-query";
import { connection } from "next/server";

import { Typography } from "@ovr/ui/components/typography";

import { requireSession } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";
import {
  flakySnapshotsListInfiniteOptions,
  warningSnapshotsListInfiniteOptions,
} from "@/lib/orpc/snapshots-query";

import { BuildThroughputCard } from "../_components/BuildThroughputCard";
import { CaptureDurationCard } from "../_components/CaptureDurationCard";
import { FlakySnapshotsSection } from "../_components/FlakySnapshotsSection";
import { OverviewButtonLinksList } from "../_components/OverviewButtonLinksList";
import { OverviewPageShell } from "../_components/OverviewPageShell";
import { SlowestSnapshotsCard } from "../_components/SlowestSnapshotsCard";
import { SnapshotThroughputCard } from "../_components/SnapshotThroughputCard";
import { WarningSnapshotsSection } from "../_components/WarningSnapshotsSection";

export default async function OverviewPage() {
  await connection();
  await requireSession();

  const queryClient = getQueryClient();

  await Promise.all([
    queryClient.query(orpcServer.builds.getThroughput.queryOptions()).catch(noop),
    queryClient.query(orpcServer.snapshots.getThroughput.queryOptions()).catch(noop),
    queryClient.query(orpcServer.snapshots.getCaptureDurations.queryOptions()).catch(noop),
    queryClient.query(orpcServer.snapshots.listSlowest.queryOptions()).catch(noop),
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
        links={<OverviewButtonLinksList />}
        charts={
          <>
            <BuildThroughputCard />
            <SnapshotThroughputCard />
            <CaptureDurationCard />
            <SlowestSnapshotsCard />
          </>
        }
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
