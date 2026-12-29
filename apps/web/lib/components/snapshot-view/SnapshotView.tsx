import { notFound } from "next/navigation";

import { Separator } from "@ovr/ui/components/separator";

import { serverClient } from "@/lib/router";
import { serverError } from "@/lib/utils/errors";
import { type SnapshotFilters } from "@/lib/utils/snapshotFilters";

import { getSnapshotAndBuild } from "./getSnapshotAndBuild";
import { SnapshotActionsMenu } from "./snapshot-actions/SnapshotActionsMenu";
import { SnapshotActionsRow } from "./snapshot-actions/SnapshotActionsRow";
import { SnapshotNavigation } from "./snapshot-actions/SnapshotNavigation";
import { SnapshotSidebarToggle } from "./snapshot-actions/SnapshotSidebarToggle";
import { SnapshotZoomButton, SnapshotZoomMenuItem } from "./snapshot-actions/SnapshotZoomButton";
import { SnapshotHeader } from "./snapshot-header/SnapshotHeader";
import { SnapshotSourceLinks } from "./snapshot-header/SnapshotSourceLinks";
import { SnapshotImageSection } from "./snapshot-image-section/SnapshotImageSection";
import { SnapshotLayout } from "./snapshot-layout/SnapshotLayout";
import { SnapshotSidebarContent } from "./snapshot-sidebar/SnapshotSidebarContent";

type SnapshotViewProps = {
  snapshotId: string;
  filters: SnapshotFilters;
  backPath: string;
  snapshotsPath: string;
};

export const SnapshotView = async ({
  snapshotId,
  filters,
  backPath,
  snapshotsPath,
}: SnapshotViewProps) => {
  const [{ snapshot, build, storybookHref }, [adjacentError, adjacent]] = await Promise.all([
    getSnapshotAndBuild(snapshotId),
    serverClient.snapshots.getAdjacent({ snapshotId, ...filters }),
  ]);

  if (adjacentError?.code === "NOT_FOUND") {
    notFound();
  }

  if (adjacentError) {
    serverError(adjacentError);
  }

  return (
    <SnapshotLayout
      actions={
        <SnapshotActionsRow
          navigation={
            <SnapshotNavigation
              backPath={backPath}
              snapshotsPath={snapshotsPath}
              adjacent={adjacent}
              filters={filters}
            />
          }
        >
          {snapshot.imagePath ? (
            <>
              <SnapshotZoomButton className="hidden md:inline-flex" />
              <Separator orientation="vertical" className="mx-1 hidden h-5 md:block" />
            </>
          ) : null}
          <SnapshotSidebarToggle snapshotId={snapshot.id} />
          {snapshot.imagePath ? (
            <SnapshotActionsMenu className="md:hidden">
              <SnapshotZoomMenuItem />
            </SnapshotActionsMenu>
          ) : null}
        </SnapshotActionsRow>
      }
      sidebar={<SnapshotSidebarContent snapshot={snapshot} />}
    >
      <SnapshotHeader snapshot={snapshot} storybookHref={storybookHref}>
        <SnapshotSourceLinks snapshot={snapshot} build={build} />
      </SnapshotHeader>
      <SnapshotImageSection snapshot={snapshot} />
    </SnapshotLayout>
  );
};
