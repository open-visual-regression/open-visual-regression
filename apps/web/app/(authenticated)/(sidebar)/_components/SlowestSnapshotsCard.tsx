"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useId } from "react";

import { type SlowSnapshotSchema } from "@ovr/api/contracts/snapshots";
import { CardContent } from "@ovr/ui/components/card";
import { FolderIcon, GlobeIcon, Icon } from "@ovr/ui/components/icon";
import { ResolutionIcon } from "@ovr/ui/components/resolution-icon";
import { Sparkline } from "@ovr/ui/components/sparkline";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { CardSurface } from "@/lib/components/card-link/CardSurface";
import { MetadataItem } from "@/lib/components/metadata-item/MetadataItem";
import { MetadataList } from "@/lib/components/metadata-list/MetadataList";
import { orpc } from "@/lib/orpc/client";
import { formatDuration } from "@/lib/utils/date";

type SlowestSnapshotsListProps = {
  children: React.ReactNode;
};

const SlowestSnapshotsList = ({ children }: SlowestSnapshotsListProps) => (
  <div className="relative min-h-64 flex-1 border-t border-ovr-border-subtle">
    <ol className="absolute inset-0 divide-y divide-ovr-border-subtle overflow-x-hidden overflow-y-auto">
      {children}
    </ol>
  </div>
);

type SlowestSnapshotRowProps = {
  snapshot: SlowSnapshotSchema;
};

const SlowestSnapshotRow = ({ snapshot }: SlowestSnapshotRowProps) => {
  const duration = formatDuration(snapshot.captureDurationMs);

  return (
    <li>
      <Link
        href={`/projects/${snapshot.project.id}/builds/${snapshot.buildId}/snapshots/${snapshot.id}`}
        aria-label={`snapshot of ${snapshot.targetTitle} ${snapshot.targetName}, ${snapshot.project.name}, ${snapshot.browser} ${snapshot.viewportName}, took ${duration}`}
        className="flex min-w-0 items-center justify-between gap-4 px-4 py-1.5 no-underline transition-colors hover:bg-ovr-hover focus-visible:bg-ovr-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ovr-accent"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <Typography variant="code" className="truncate">
            {snapshot.targetName}
          </Typography>
          <Typography variant="caption" className="truncate">
            {snapshot.targetTitle}
          </Typography>
          <MetadataList className="gap-x-3">
            <MetadataItem
              icon={<Icon icon={FolderIcon} size={12} className="shrink-0" />}
              className="min-w-0 max-w-full"
            >
              <span className="truncate">{snapshot.project.name}</span>
            </MetadataItem>
            <MetadataItem icon={<Icon icon={GlobeIcon} size={12} className="shrink-0" />}>
              {snapshot.browser}
            </MetadataItem>
            <MetadataItem
              icon={
                <ResolutionIcon width={snapshot.viewportWidth} size={12} className="shrink-0" />
              }
            >
              {snapshot.viewportName}
            </MetadataItem>
          </MetadataList>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          {snapshot.recentCaptureDurationsMs.length > 1 ? (
            <div className="hidden sm:block">
              <Sparkline label="recent durations" values={snapshot.recentCaptureDurationsMs} />
            </div>
          ) : null}
          <Typography className="w-12 text-right">{duration}</Typography>
        </div>
      </Link>
    </li>
  );
};

export const SlowestSnapshotsCard = () => {
  const titleId = useId();
  const { data, isError } = useQuery(orpc.snapshots.listSlowest.queryOptions());

  if (isError) {
    return null;
  }

  if (!data) {
    return <SlowestSnapshotsCardSkeleton />;
  }

  return (
    <CardSurface as="section" aria-labelledby={titleId} className="gap-3 pb-0">
      <CardContent>
        <Typography id={titleId} variant="h3" as="h2">
          slowest snapshots
        </Typography>
      </CardContent>
      <SlowestSnapshotsList>
        {data.snapshots.map((snapshot) => (
          <SlowestSnapshotRow key={snapshot.id} snapshot={snapshot} />
        ))}
        {data.snapshots.length === 0 ? (
          <li className="flex h-20 items-center justify-center px-3 text-center">
            <Typography variant="body-sm" className="text-ovr-fg-secondary">
              no snapshots found
            </Typography>
          </li>
        ) : null}
      </SlowestSnapshotsList>
    </CardSurface>
  );
};

const SKELETON_ROW_COUNT = 4;

export const SlowestSnapshotsCardSkeleton = () => (
  <CardSurface aria-hidden className="gap-3 pb-0">
    <CardContent>
      <TypographySkeleton variant="h3" className="w-40" />
    </CardContent>
    <SlowestSnapshotsList>
      {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
        <li key={index} className="flex items-center justify-between gap-4 px-4 py-1.5">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <TypographySkeleton variant="code" className="w-1/2" />
            <TypographySkeleton variant="caption" className="w-1/3" />
            <TypographySkeleton variant="caption" className="w-2/3" />
          </div>
          <TypographySkeleton className="w-12" />
        </li>
      ))}
    </SlowestSnapshotsList>
  </CardSurface>
);
