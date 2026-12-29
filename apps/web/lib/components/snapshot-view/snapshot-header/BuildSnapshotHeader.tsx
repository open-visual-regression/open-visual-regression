import type { BuildSchema } from "@ovr/api/contracts/builds";
import { FolderIcon, Icon } from "@ovr/ui/components/icon";
import { Typography } from "@ovr/ui/components/typography";

import { MetadataItem } from "@/lib/components/metadata-item/MetadataItem";
import { NewBadge } from "@/lib/components/NewBadge";
import { SnapshotStatusBadge } from "@/lib/components/SnapshotStatusBadge";

import { SnapshotHeader, type SnapshotHeaderProps } from "./SnapshotHeader";

export type BuildSnapshotHeaderProps = Pick<SnapshotHeaderProps, "snapshot" | "storybookHref"> & {
  build: BuildSchema;
  showProject?: boolean;
};

export const BuildSnapshotHeader = ({
  snapshot,
  build,
  storybookHref,
  showProject = false,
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
    {showProject ? (
      <MetadataItem
        icon={<Icon icon={FolderIcon} size={12} className="shrink-0" />}
        className="min-w-0 max-w-full"
      >
        <span className="truncate">{snapshot.project.name}</span>
      </MetadataItem>
    ) : null}
    <Typography variant="caption">{build.name}</Typography>
  </SnapshotHeader>
);
