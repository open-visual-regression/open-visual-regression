import { dehydrate, HydrationBoundary } from "@tanstack/react-query";

import { BoxIcon, CameraIcon, FolderIcon } from "@ovr/ui/components/icon";
import { Typography } from "@ovr/ui/components/typography";

import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";
import { flaggedSnapshotsListInfiniteOptions } from "@/lib/orpc/snapshots-query";

import { FlakySnapshotsSection } from "../_components/FlakySnapshotsSection";
import { OverviewLinkCard } from "../_components/OverviewLinkCard";
import { OverviewPageShell } from "../_components/OverviewPageShell";

export default async function OverviewPage() {
  const queryClient = getQueryClient();

  await queryClient.prefetchInfiniteQuery(
    orpcServer.snapshots.list.infiniteOptions(flaggedSnapshotsListInfiniteOptions("flaky")),
  );

  return (
    <OverviewPageShell
      heading={
        <Typography variant="h1" as="h1">
          overview
        </Typography>
      }
      links={
        <>
          <OverviewLinkCard href="/projects" icon={FolderIcon} label="projects" />
          <OverviewLinkCard href="/builds" icon={BoxIcon} label="builds" />
          <OverviewLinkCard href="/snapshots" icon={CameraIcon} label="snapshots" />
        </>
      }
      carousels={
        <HydrationBoundary state={dehydrate(queryClient)}>
          <FlakySnapshotsSection />
        </HydrationBoundary>
      }
    />
  );
}
