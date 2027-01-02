import { requireSession } from "@/lib/auth/session";
import { SnapshotView } from "@/lib/components/snapshot-view/SnapshotView";
import { parseAllSnapshotsFilters } from "@/lib/utils/snapshotFilters";

type SnapshotPageProps = PageProps<"/snapshots/[snapshotId]">;

export default async function SnapshotPage(props: SnapshotPageProps) {
  const { snapshotId } = await props.params;

  await requireSession();

  return (
    <SnapshotView
      snapshotId={snapshotId}
      filters={parseAllSnapshotsFilters(await props.searchParams)}
      backPath="/snapshots"
      snapshotsPath="/snapshots"
    />
  );
}
