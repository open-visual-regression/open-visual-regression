import {
  type BuildComparisonFallbackReason,
  type BuildDetailSchema,
  type SnapshotDisplayStatus,
} from "@ovr/api/contracts/builds";
import { Alert, AlertDescription, AlertTitle } from "@ovr/ui/components/alert";
import { BadgeSkeleton } from "@ovr/ui/components/badge";
import {
  Icon,
  FastForwardIcon,
  CircleSlash2Icon,
  TimerIcon,
  TriangleAlertIcon,
  UserIcon,
} from "@ovr/ui/components/icon";
import {
  SegmentedProgress,
  SegmentedProgressSkeleton,
} from "@ovr/ui/components/segmented-progress";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";
import { cn } from "@ovr/ui/lib/utils";

import { ButtonLink } from "@/lib/components/button-link/ButtonLink";
import { ExternalLink } from "@/lib/components/external-link/ExternalLink";
import { MetadataItem } from "@/lib/components/metadata-item/MetadataItem";
import { MetadataList } from "@/lib/components/metadata-list/MetadataList";
import { RunBadge } from "@/lib/components/RunBadge";
import { formatBuildTimingBreakdown } from "@/lib/utils/buildTimings";
import { formatDuration, formatRelativeDateTime } from "@/lib/utils/date";

import { BuildActionsMenu } from "./BuildActionsMenu";
import { BuildApproveButton } from "./BuildApproveButton";
import { BuildBranches } from "./BuildBranches";
import { BuildCancelButton } from "./BuildCancelButton";
import { BuildRebuildButton } from "./BuildRebuildButton";
import { BuildRejectButton } from "./BuildRejectButton";
import { BuildStatusStream } from "./BuildStatusStream";

export type BuildHeaderProps = {
  build: BuildDetailSchema;
  snapshotCounts: Record<SnapshotDisplayStatus, number>;
  storybookHref: string | null;
  canReview: boolean;
};

const FALLBACK_REASON_LABEL: Record<BuildComparisonFallbackReason, string> = {
  ref_not_found: "the upload couldn't find the branch",
  not_stacked: "this commit isn't based on it",
  build_failed: "its build failed",
  not_built: "it had no finished build",
};

export const BuildHeader = ({
  build,
  snapshotCounts,
  storybookHref,
  canReview,
}: BuildHeaderProps) => {
  const total = Object.values(snapshotCounts).reduce((sum, count) => sum + count, 0);
  const hasReviewable =
    snapshotCounts.approved + snapshotCounts.rejected + snapshotCounts.needs_review > 0;
  const isCancelable = build.status === "queued" || build.status === "processing";
  const isCanceled = build.status === "canceled";
  const showCancel = canReview && isCancelable;
  const showRebuild = canReview && !isCancelable && build.isRebuildable;
  const showReviewActions = canReview && build.isReviewable && hasReviewable;
  const showLatestBuild = build.latestBuildId !== null;
  const latestBuildHref = showLatestBuild
    ? `/projects/${build.project.id}/builds/${build.latestBuildId}`
    : null;
  const hasSecondaryActions = showLatestBuild || showCancel || showRebuild;
  const showActionsMenu =
    hasSecondaryActions ||
    storybookHref !== null ||
    build.pullRequestUrl !== null ||
    build.commitUrl !== null;
  const showWideActions = hasSecondaryActions || showReviewActions;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-start md:gap-x-4 md:gap-y-2">
        <div className="flex flex-row items-start gap-2 md:contents">
          <Typography variant="h1" as="h1" className="min-w-0 flex-1 md:order-1 md:truncate">
            {build.name}
          </Typography>
          {showActionsMenu ? (
            <BuildActionsMenu
              buildId={build.id}
              projectId={build.project.id}
              pullRequestHref={build.pullRequestUrl}
              commitHref={build.commitUrl}
              storybookHref={storybookHref}
              latestBuildHref={latestBuildHref}
              canCancel={showCancel}
              canRebuild={showRebuild}
              className="md:hidden"
            />
          ) : null}
        </div>
        <MetadataList className="md:order-3 md:basis-full">
          <div className="flex items-center gap-2">
            <BuildStatusStream buildId={build.id} initialStatus={build.status} />
            <RunBadge runNumber={build.runNumber} />
          </div>
          <BuildBranches build={build} />
          {build.comparison?.fallbackReason ? (
            <MetadataItem icon={<Icon icon={TriangleAlertIcon} size={10} />}>
              not compared with {build.comparison.baseBranch}:{" "}
              {FALLBACK_REASON_LABEL[build.comparison.fallbackReason]}
            </MetadataItem>
          ) : null}
          {build.pullRequestUrl ? (
            <ExternalLink href={build.pullRequestUrl} className="hidden md:inline-flex">
              view pull request
            </ExternalLink>
          ) : null}
          {build.commitUrl ? (
            <ExternalLink href={build.commitUrl} className="hidden md:inline-flex">
              view commit
            </ExternalLink>
          ) : null}
          {storybookHref ? (
            <ExternalLink href={storybookHref} className="hidden md:inline-flex">
              view storybook
            </ExternalLink>
          ) : null}
          {build.author ? (
            <MetadataItem icon={<Icon icon={UserIcon} size={10} />}>{build.author}</MetadataItem>
          ) : null}
          <Typography variant="caption">
            {formatRelativeDateTime(new Date(build.createdAt))}
          </Typography>
          {build.durationMs ? (
            <MetadataItem
              icon={<Icon icon={TimerIcon} size={10} role="img" aria-label="build duration" />}
            >
              took {formatDuration(build.durationMs)} ({formatBuildTimingBreakdown(build)})
            </MetadataItem>
          ) : null}
          {isCanceled ? (
            <MetadataItem icon={<Icon icon={CircleSlash2Icon} size={10} />}>
              canceled by {build.canceledBy ?? "the system"}
            </MetadataItem>
          ) : null}
        </MetadataList>
        {showWideActions ? (
          <div
            className={cn(
              "flex w-full flex-row justify-end gap-2 md:order-2 md:w-auto md:justify-start",
              !showReviewActions && "hidden md:flex",
            )}
          >
            {hasSecondaryActions ? (
              <div className="hidden md:contents">
                {latestBuildHref ? (
                  <ButtonLink href={latestBuildHref} variant="outline" color="neutral">
                    view latest build
                    <Icon icon={FastForwardIcon} size={10} />
                  </ButtonLink>
                ) : null}
                {showCancel ? <BuildCancelButton buildId={build.id} /> : null}
                {showRebuild ? (
                  <BuildRebuildButton buildId={build.id} projectId={build.project.id} />
                ) : null}
              </div>
            ) : null}
            {showReviewActions ? (
              <>
                <BuildRejectButton buildId={build.id} rejected={build.status === "rejected"} />
                <BuildApproveButton buildId={build.id} approved={build.status === "approved"} />
              </>
            ) : null}
          </div>
        ) : null}
      </div>
      {build.errorMessage ? (
        <Alert color="red">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{build.errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      {total > 0 ? (
        <SegmentedProgress
          title={`${total} snapshots`}
          segments={[
            { label: "error", count: snapshotCounts.error, color: "red" },
            { label: "needs review", count: snapshotCounts.needs_review, color: "amber" },
            { label: "rejected", count: snapshotCounts.rejected, color: "red" },
            { label: "approved", count: snapshotCounts.approved, color: "green" },
            { label: "auto approved", count: snapshotCounts.auto_approved, color: "green" },
            { label: "unchanged", count: snapshotCounts.unchanged, color: "blue" },
            { label: "processing", count: snapshotCounts.processing, color: "purple" },
            { label: "queued", count: snapshotCounts.queued, color: "gray" },
            { label: "canceled", count: snapshotCounts.canceled, color: "gray" },
            { label: "skipped", count: snapshotCounts.skipped, color: "gray" },
          ]}
        />
      ) : null}
    </div>
  );
};

export const BuildHeaderSkeleton = () => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-start md:gap-x-4 md:gap-y-2">
      <TypographySkeleton variant="h1" className="w-72 min-w-0 md:order-1 md:flex-1" />
      <div className="flex w-full flex-row gap-2 md:order-2 md:w-auto">
        <Skeleton className="h-8 flex-1 rounded-md md:w-20 md:flex-none" />
        <Skeleton className="h-8 flex-1 rounded-md md:w-24 md:flex-none" />
      </div>
      <MetadataList className="md:order-3 md:basis-full">
        <BadgeSkeleton className="w-20" />
        <TypographySkeleton variant="caption" className="w-24" />
        <TypographySkeleton variant="caption" className="w-16" />
        <TypographySkeleton variant="caption" className="w-20" />
        <TypographySkeleton variant="caption" className="w-24" />
      </MetadataList>
    </div>
    <SegmentedProgressSkeleton />
  </div>
);
