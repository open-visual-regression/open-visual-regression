import type { GetAdjacentOutputSchema } from "@ovr/api/contracts/snapshots";
import { ChevronLeftIcon, ChevronRightIcon, CornerLeftUpIcon } from "@ovr/ui/components/icon";
import { Typography } from "@ovr/ui/components/typography";

import { ResponsiveActionButton } from "@/lib/components/responsive-action-button/ResponsiveActionButton";
import { type SnapshotFilters, withSnapshotFilters } from "@/lib/utils/snapshotFilters";

export type SnapshotNavigationProps = {
  backPath: string;
  snapshotsPath: string;
  adjacent: GetAdjacentOutputSchema;
  filters?: SnapshotFilters;
};

export const SnapshotNavigation = ({
  backPath,
  snapshotsPath,
  adjacent: { prevSnapshotId, nextSnapshotId, position, total },
  filters,
}: SnapshotNavigationProps) => {
  const getSnapshotHref = (id: string) => withSnapshotFilters(`${snapshotsPath}/${id}`, filters);

  return (
    <>
      <ResponsiveActionButton href={withSnapshotFilters(backPath, filters)} icon={CornerLeftUpIcon}>
        back
      </ResponsiveActionButton>
      {prevSnapshotId || nextSnapshotId ? (
        <>
          <ResponsiveActionButton
            href={prevSnapshotId ? getSnapshotHref(prevSnapshotId) : null}
            disabled={!prevSnapshotId}
            icon={ChevronLeftIcon}
          >
            prev
          </ResponsiveActionButton>
          {position !== null && total !== null ? (
            <Typography variant="caption" className="tabular-nums">
              {position}/{total}
            </Typography>
          ) : null}
          <ResponsiveActionButton
            href={nextSnapshotId ? getSnapshotHref(nextSnapshotId) : null}
            disabled={!nextSnapshotId}
            icon={ChevronRightIcon}
            iconPosition="end"
          >
            next
          </ResponsiveActionButton>
        </>
      ) : null}
    </>
  );
};
