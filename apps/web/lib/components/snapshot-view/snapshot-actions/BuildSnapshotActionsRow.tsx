import type { DiffSchema } from "@ovr/api/contracts/diffs";
import type { SnapshotSchema } from "@ovr/api/contracts/snapshots";
import { FastForwardIcon } from "@ovr/ui/components/icon";
import { Separator } from "@ovr/ui/components/separator";

import {
  ResponsiveActionButton,
  ResponsiveActionButtonSkeleton,
} from "@/lib/components/responsive-action-button/ResponsiveActionButton";
import { withSnapshotFilters } from "@/lib/utils/snapshotFilters";

import { diffImagesOf, hasDiffImages } from "../snapshot-pane/diffImages";
import { BuildSnapshotActionsMenu } from "./BuildSnapshotActionsMenu";
import { SnapshotActionsRow, SnapshotActionsRowSkeleton } from "./SnapshotActionsRow";
import { SnapshotDiffSwitch } from "./SnapshotDiffSwitch";
import { SnapshotNavigation, type SnapshotNavigationProps } from "./SnapshotNavigation";
import { SnapshotRebuildButton } from "./SnapshotRebuildButton";
import { SnapshotSidebarToggle } from "./SnapshotSidebarToggle";
import { SnapshotVoteButtons } from "./SnapshotVoteButtons";
import { SnapshotZoomButton } from "./SnapshotZoomButton";

export type BuildSnapshotActionsRowProps = SnapshotNavigationProps & {
  snapshot: SnapshotSchema;
  diff: DiffSchema | null;
  latestBuildId: string | null;
  canReview: boolean;
  hasVoted: boolean;
};

export const BuildSnapshotActionsRow = ({
  snapshot,
  diff,
  latestBuildId,
  canReview,
  hasVoted,
  backPath,
  snapshotsPath,
  adjacent,
  filters,
}: BuildSnapshotActionsRowProps) => {
  const { buildId, project } = snapshot;
  const nextHref =
    adjacent.nextSnapshotId && !hasVoted
      ? withSnapshotFilters(`${snapshotsPath}/${adjacent.nextSnapshotId}`, filters)
      : null;
  const latestBuildHref = latestBuildId ? `/projects/${project.id}/builds/${latestBuildId}` : null;
  const canRebuild = canReview && snapshot.isRebuildable;
  const hasDiff = hasDiffImages(diffImagesOf(diff));
  const canZoom = snapshot.imagePath !== null;

  return (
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
      {hasDiff ? <SnapshotDiffSwitch className="hidden md:flex" /> : null}
      {canZoom ? <SnapshotZoomButton className="hidden md:inline-flex" /> : null}
      {hasDiff || canZoom ? (
        <Separator orientation="vertical" className="mx-1 hidden h-5 md:block" />
      ) : null}
      {latestBuildHref ? (
        <ResponsiveActionButton
          href={latestBuildHref}
          icon={FastForwardIcon}
          iconPosition="end"
          className="hidden md:inline-flex"
        >
          view latest build
        </ResponsiveActionButton>
      ) : null}
      {canRebuild ? (
        <SnapshotRebuildButton
          buildId={buildId}
          snapshotId={snapshot.id}
          className="hidden md:inline-flex"
        />
      ) : null}
      {canReview && snapshot.isReviewable && diff ? (
        <SnapshotVoteButtons diffId={diff.id} status={snapshot.status} nextHref={nextHref} />
      ) : null}
      <SnapshotSidebarToggle snapshotId={snapshot.id} />
      {hasDiff || canZoom || latestBuildHref || canRebuild ? (
        <BuildSnapshotActionsMenu
          buildId={buildId}
          snapshotId={snapshot.id}
          hasDiff={hasDiff}
          canZoom={canZoom}
          latestBuildHref={latestBuildHref}
          canRebuild={canRebuild}
          className="md:hidden"
        />
      ) : null}
    </SnapshotActionsRow>
  );
};

export const BuildSnapshotActionsRowSkeleton = () => (
  <SnapshotActionsRowSkeleton>
    <ResponsiveActionButtonSkeleton className="lg:w-20" />
    <ResponsiveActionButtonSkeleton className="lg:w-24" />
  </SnapshotActionsRowSkeleton>
);
