import { SnapshotView } from "@/lib/components/snapshot-view/SnapshotView";
import { parseSnapshotFilters } from "@/lib/utils/snapshotFilters";

type SnapshotPageProps = PageProps<"/projects/[projectId]/builds/[buildId]/snapshots/[snapshotId]">;

export default async function SnapshotPage(props: SnapshotPageProps) {
  const { projectId, buildId, snapshotId } = await props.params;
  const buildPath = `/projects/${projectId}/builds/${buildId}`;

  return (
    <SnapshotView
      snapshotId={snapshotId}
      buildId={buildId}
      filters={parseSnapshotFilters(await props.searchParams)}
      backPath={buildPath}
      snapshotsPath={`${buildPath}/snapshots`}
    />
  );
}
