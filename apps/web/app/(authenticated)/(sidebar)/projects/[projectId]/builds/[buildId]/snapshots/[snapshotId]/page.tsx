import { requireSession } from "@/lib/auth/session";
import { BuildSnapshotView } from "@/lib/components/snapshot-view/BuildSnapshotView";
import { parseSnapshotFilters } from "@/lib/utils/snapshotFilters";

type SnapshotPageProps = PageProps<"/projects/[projectId]/builds/[buildId]/snapshots/[snapshotId]">;

export default async function SnapshotPage(props: SnapshotPageProps) {
  const { projectId, buildId, snapshotId } = await props.params;
  const buildPath = `/projects/${projectId}/builds/${buildId}`;

  await requireSession();

  return (
    <BuildSnapshotView
      snapshotId={snapshotId}
      buildId={buildId}
      filters={parseSnapshotFilters(await props.searchParams)}
      backPath={buildPath}
      snapshotsPath={`${buildPath}/snapshots`}
    />
  );
}
