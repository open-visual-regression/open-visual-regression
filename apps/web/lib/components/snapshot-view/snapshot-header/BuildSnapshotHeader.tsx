import type { BuildSchema } from "@ovr/api/contracts/builds";
import { BadgeSkeleton } from "@ovr/ui/components/badge";
import { Typography } from "@ovr/ui/components/typography";

import { NewBadge } from "@/lib/components/NewBadge";
import { SnapshotStatusBadge } from "@/lib/components/SnapshotStatusBadge";

import { SnapshotHeader, SnapshotHeaderSkeleton, type SnapshotHeaderProps } from "./SnapshotHeader";

export type BuildSnapshotHeaderProps = Pick<SnapshotHeaderProps, "snapshot" | "storybookHref"> & {
  build: BuildSchema;
};

export const BuildSnapshotHeader = ({
  snapshot,
  build,
  storybookHref,
}: BuildSnapshotHeaderProps) => (
  <SnapshotHeader
    snapshot={snapshot}
    storybookHref={storybookHref}
    badges={
      <>
        {snapshot.isNew ? <NewBadge /> : null}
        <SnapshotStatusBadge status={snapshot.status} />
      </>
    }
  >
    <Typography variant="caption">{build.name}</Typography>
  </SnapshotHeader>
);

export const BuildSnapshotHeaderSkeleton = () => (
  <SnapshotHeaderSkeleton badges={<BadgeSkeleton className="w-24" />} />
);
