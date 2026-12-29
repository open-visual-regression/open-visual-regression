import { BuildSnapshotView } from "@/lib/components/snapshot-view/BuildSnapshotView";
import { parseAllSnapshotsFilters } from "@/lib/utils/snapshotFilters";

type SnapshotPageProps = PageProps<"/snapshots/[snapshotId]">;

export default async function SnapshotPage(props: SnapshotPageProps) {
  const { snapshotId } = await props.params;

  return (
    <BuildSnapshotView
      snapshotId={snapshotId}
      filters={parseAllSnapshotsFilters(await props.searchParams)}
      backPath="/snapshots"
      snapshotsPath="/snapshots"
      showProject
    />
  );
}
