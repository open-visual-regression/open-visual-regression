import type { BuildSchema } from "@ovr/api/contracts/builds";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";
import { FolderIcon, Icon } from "@ovr/ui/components/icon";

import { formatCommitSha } from "@/lib/components/builds-section/formatCommitSha";
import { ButtonLink } from "@/lib/components/button-link/ButtonLink";
import { MetadataItem } from "@/lib/components/metadata-item/MetadataItem";

export type SnapshotSourceLinksProps = {
  snapshot: Pick<SnapshotSchema, "id" | "project">;
  build: Pick<BuildSchema, "id" | "name" | "commitSha">;
};

export const SnapshotSourceLinks = ({ snapshot, build }: SnapshotSourceLinksProps) => {
  const projectPath = `/projects/${snapshot.project.id}`;

  return (
    <>
      <MetadataItem
        icon={<Icon icon={FolderIcon} size={12} className="shrink-0" />}
        className="min-w-0 max-w-full"
      >
        <ButtonLink
          href={projectPath}
          variant="link"
          color="neutral"
          className="min-w-0 shrink normal-case"
        >
          <span className="min-w-0 overflow-x-clip text-ellipsis">{snapshot.project.name}</span>
        </ButtonLink>
      </MetadataItem>
      <ButtonLink
        href={`${projectPath}/builds/${build.id}/snapshots/${snapshot.id}`}
        variant="link"
        color="neutral"
        className="min-w-0 max-w-full normal-case"
      >
        <span className="min-w-0 overflow-x-clip text-ellipsis">
          {build.name ?? formatCommitSha(build.commitSha)}
        </span>
      </ButtonLink>
    </>
  );
};
