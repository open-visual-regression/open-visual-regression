import { type BuildSnapshotSchema } from "@ovr/api/contracts/snapshots";
import { FolderIcon, GlobeIcon, Icon, TimerIcon } from "@ovr/ui/components/icon";
import { ResolutionIcon } from "@ovr/ui/components/resolution-icon";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";
import { cn } from "@ovr/ui/lib/utils";

import { CardLink } from "@/lib/components/card-link/CardLink";
import { CardSurface } from "@/lib/components/card-link/CardSurface";
import { FlakyBadge } from "@/lib/components/FlakyBadge";
import { Image } from "@/lib/components/image/Image";
import { MetadataItem } from "@/lib/components/metadata-item/MetadataItem";
import { MetadataList } from "@/lib/components/metadata-list/MetadataList";
import { NewBadge } from "@/lib/components/NewBadge";
import { SnapshotBadges } from "@/lib/components/SnapshotBadges";
import { getSnapshotStatusLabel, SnapshotStatusBadge } from "@/lib/components/SnapshotStatusBadge";
import { VideoPlayOverlay } from "@/lib/components/VideoPlayOverlay";
import { WarningBadge } from "@/lib/components/WarningBadge";
import { formatDuration } from "@/lib/utils/date";
import { type SnapshotFilters, withSnapshotFilters } from "@/lib/utils/snapshotFilters";
import { getStoragePath } from "@/lib/utils/storage";

type SnapshotCardSlotProps = {
  className?: string;
  children?: React.ReactNode;
};

const SnapshotCardPreview = ({ className, children }: SnapshotCardSlotProps) => (
  <div
    className={cn(
      "relative h-40 overflow-hidden border-b border-ovr-border-subtle bg-ovr-inset bg-pixel-grid",
      className,
    )}
  >
    {children}
  </div>
);

const SnapshotCardBody = ({ className, children }: SnapshotCardSlotProps) => (
  <div className={cn("flex min-w-0 flex-col gap-1 px-3 py-2.5", className)}>{children}</div>
);

type SnapshotCardProps = {
  snapshot: BuildSnapshotSchema;
  filters?: SnapshotFilters;
  showProject?: boolean;
  showStatus?: boolean;
};

export const SnapshotCard = ({
  snapshot,
  filters,
  showProject = false,
  showStatus = true,
}: SnapshotCardProps) => {
  const imagePath = getStoragePath(
    snapshot.imagePath ?? (snapshot.status === "skipped" ? snapshot.baselineImagePath : null),
  );
  const isNew = snapshot.flags.includes("new");
  const label = [
    `snapshot of ${snapshot.targetTitle} ${snapshot.targetName}`,
    showProject ? snapshot.project.name : null,
    [snapshot.browser, snapshot.viewportName].filter(Boolean).join(" "),
    showStatus ? getSnapshotStatusLabel(snapshot.status, snapshot.mediaType) : null,
    isNew ? "new" : null,
    snapshot.hasUncaughtPageError ? "has warnings" : null,
    snapshot.isFlaky ? "flaky" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <CardLink
      href={withSnapshotFilters(
        `/projects/${snapshot.project.id}/builds/${snapshot.buildId}/snapshots/${snapshot.id}`,
        filters,
      )}
      className="gap-0 py-0"
      aria-label={label}
    >
      <SnapshotCardPreview>
        {imagePath ? (
          <Image
            src={imagePath}
            alt={`snapshot of ${snapshot.targetTitle} ${snapshot.targetName}`}
            className="absolute inset-0 h-full w-full object-cover"
            errorFallback={
              <div className="absolute inset-0 flex items-center justify-center">
                <Typography variant="caption">failed to load snapshot</Typography>
              </div>
            }
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Typography variant="caption">no preview</Typography>
          </div>
        )}
        {snapshot.mediaType === "video" ? <VideoPlayOverlay /> : null}
        <div className="absolute inset-x-2 bottom-2">
          <SnapshotBadges>
            {snapshot.hasUncaughtPageError ? <WarningBadge /> : null}
            {snapshot.isFlaky ? <FlakyBadge filled /> : null}
            {isNew ? <NewBadge variant="solid" /> : null}
            {showStatus ? (
              <SnapshotStatusBadge status={snapshot.status} mediaType={snapshot.mediaType} filled />
            ) : null}
          </SnapshotBadges>
        </div>
      </SnapshotCardPreview>
      <SnapshotCardBody>
        <Typography variant="code" className="truncate">
          {snapshot.targetName}
        </Typography>
        <Typography variant="caption" className="truncate">
          {snapshot.targetTitle}
        </Typography>
        <MetadataList className="gap-x-3">
          {showProject ? (
            <MetadataItem
              icon={<Icon icon={FolderIcon} size={12} className="shrink-0" />}
              className="min-w-0 max-w-full"
            >
              <span className="truncate">{snapshot.project.name}</span>
            </MetadataItem>
          ) : null}
          {snapshot.browser ? (
            <MetadataItem icon={<Icon icon={GlobeIcon} size={12} className="shrink-0" />}>
              {snapshot.browser}
            </MetadataItem>
          ) : null}
          {snapshot.viewportWidth ? (
            <MetadataItem
              icon={
                <ResolutionIcon width={snapshot.viewportWidth} size={12} className="shrink-0" />
              }
            >
              {snapshot.viewportName}
            </MetadataItem>
          ) : null}
          {snapshot.processingMs ? (
            <MetadataItem
              icon={
                <Icon
                  icon={TimerIcon}
                  size={12}
                  className="shrink-0"
                  role="img"
                  aria-label={snapshot.mediaType === "video" ? "run time" : "processing time"}
                />
              }
            >
              {formatDuration(snapshot.processingMs)}
            </MetadataItem>
          ) : null}
        </MetadataList>
      </SnapshotCardBody>
    </CardLink>
  );
};

type MetadataItemSkeletonProps = { className: string };

const MetadataItemSkeleton = ({ className }: MetadataItemSkeletonProps) => (
  <span className="flex items-center gap-1">
    <Skeleton className="size-3 shrink-0" />
    <TypographySkeleton variant="caption" className={className} />
  </span>
);

type SnapshotCardSkeletonProps = {
  className?: string;
  showProject?: boolean;
};

export const SnapshotCardSkeleton = ({
  className,
  showProject = false,
}: SnapshotCardSkeletonProps) => (
  <CardSurface aria-hidden className={cn("gap-0 py-0", className)}>
    <SnapshotCardPreview />
    <SnapshotCardBody>
      <TypographySkeleton variant="code" className="w-2/3" />
      <TypographySkeleton variant="caption" className="w-1/2" />
      <MetadataList className="gap-x-3">
        {showProject ? <MetadataItemSkeleton className="w-16" /> : null}
        <MetadataItemSkeleton className="w-13" />
        <MetadataItemSkeleton className="w-11" />
        <MetadataItemSkeleton className="w-8" />
      </MetadataList>
    </SnapshotCardBody>
  </CardSurface>
);
