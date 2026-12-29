"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useId } from "react";

import {
  type SnapshotHistoryAlign,
  snapshotHistoryStatusSchema,
  type SnapshotStatusHistoryEntrySchema,
} from "@ovr/api/contracts/snapshots";
import {
  BarStrip,
  BarStripItem,
  BarStripLabels,
  BarStripMarkLegend,
} from "@ovr/ui/components/bar-strip";
import { CardContent } from "@ovr/ui/components/card";
import { SegmentLegend } from "@ovr/ui/components/segmented-progress";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { formatCommitSha } from "@/lib/components/builds-section/formatCommitSha";
import { ButtonLink } from "@/lib/components/button-link/ButtonLink";
import { CardSurface } from "@/lib/components/card-link/CardSurface";
import {
  getSnapshotStatusColor,
  getSnapshotStatusLabel,
} from "@/lib/components/SnapshotStatusBadge";
import { orpc } from "@/lib/orpc/client";
import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";
import { getDateFormatter } from "@/lib/utils/date";

const BAR_COUNT = 50;
const MIN_BARS_FOR_BOTH_DATES = 25;

const getSegments = (entries: SnapshotStatusHistoryEntrySchema[]) =>
  snapshotHistoryStatusSchema.options
    .map((status) => ({
      label: getSnapshotStatusLabel(status),
      color: getSnapshotStatusColor(status),
      count: entries.filter((entry) => entry.status === status).length,
    }))
    .filter(({ count }) => count > 0);

type SnapshotRecentHistoryProps = {
  entries: SnapshotStatusHistoryEntrySchema[];
  projectId: string;
  currentSnapshotId?: string;
};

const SnapshotRecentHistory = ({
  entries,
  projectId,
  currentSnapshotId,
}: SnapshotRecentHistoryProps) => {
  const oldest = entries.at(0);
  const newest = entries.at(-1);

  if (!oldest || !newest) {
    return <Typography variant="body-muted">no finished builds yet</Typography>;
  }

  const formatDate = getDateFormatter(new Date(oldest.createdAt));
  const tabStopId = entries.some(({ id }) => id === currentSnapshotId)
    ? currentSnapshotId
    : newest.id;
  const mainEntries = entries.filter(({ isMainBranch }) => isMainBranch);

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <BarStrip aria-label="recent history" slots={BAR_COUNT}>
          {entries.map((entry) => {
            const href = `/projects/${projectId}/builds/${entry.buildId}/snapshots/${entry.id}`;

            return (
              <BarStripItem
                key={entry.id}
                title={entry.buildName ?? formatCommitSha(entry.commitSha)}
                label={getSnapshotStatusLabel(entry.status)}
                description={`${formatDate(new Date(entry.createdAt))} · ${entry.branch}`}
                color={getSnapshotStatusColor(entry.status)}
                current={entry.id === currentSnapshotId}
                tabStop={entry.id === tabStopId}
                marked={entry.isMainBranch}
                action={
                  <ButtonLink href={href} variant="outline" color="neutral" size="sm">
                    view build
                  </ButtonLink>
                }
                render={<Link href={href} prefetch={false} />}
              />
            );
          })}
        </BarStrip>
        <BarStripLabels
          slots={BAR_COUNT}
          count={entries.length}
          start={
            entries.length >= MIN_BARS_FOR_BOTH_DATES ? (
              <Typography variant="caption">{formatDate(new Date(oldest.createdAt))}</Typography>
            ) : null
          }
          end={<Typography variant="caption">{formatDate(new Date(newest.createdAt))}</Typography>}
        />
      </div>
      <SegmentLegend segments={getSegments(entries)}>
        {mainEntries[0] ? (
          <BarStripMarkLegend>
            {mainEntries.length} {mainEntries[0].branch}
          </BarStripMarkLegend>
        ) : null}
      </SegmentLegend>
    </>
  );
};

type SnapshotRecentHistoryCardProps = {
  projectId: string;
  snapshotId: string;
  align: SnapshotHistoryAlign;
};

export const SnapshotRecentHistoryCard = ({
  projectId,
  snapshotId,
  align,
}: SnapshotRecentHistoryCardProps) => {
  const titleId = useId();
  const { sidebarOpen } = useSnapshotPreferences();
  const { data, isError } = useQuery(
    orpc.snapshots.getStatusHistory.queryOptions({
      input: { snapshotId, align },
      enabled: sidebarOpen,
    }),
  );

  if (!data && !isError) {
    return <SnapshotRecentHistoryCardSkeleton />;
  }

  return (
    <CardSurface as="section" aria-labelledby={titleId}>
      <CardContent className="flex flex-col gap-3">
        <Typography id={titleId} variant="h3" as="h2">
          recent history
        </Typography>
        {data ? (
          <SnapshotRecentHistory
            entries={data.snapshots}
            projectId={projectId}
            currentSnapshotId={align === "center" ? snapshotId : undefined}
          />
        ) : (
          <Typography variant="body-muted">failed to load recent history</Typography>
        )}
      </CardContent>
    </CardSurface>
  );
};

export const SnapshotRecentHistoryCardSkeleton = () => (
  <CardSurface aria-hidden>
    <CardContent className="flex flex-col gap-3">
      <TypographySkeleton variant="h3" className="w-36" />
      <div className="flex flex-col gap-1.5">
        <Skeleton className="mt-2 mb-1.5 h-4 rounded-xs" />
        <TypographySkeleton variant="caption" className="w-16" />
      </div>
      <TypographySkeleton variant="caption" className="w-48" />
    </CardContent>
  </CardSurface>
);
