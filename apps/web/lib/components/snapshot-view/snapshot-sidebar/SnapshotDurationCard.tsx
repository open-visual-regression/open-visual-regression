"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId } from "react";

import {
  type SnapshotDurationHistoryEntrySchema,
  type SnapshotHistoryAlign,
} from "@ovr/api/contracts/snapshots";
import { CardContent } from "@ovr/ui/components/card";
import { LineChart, type LineChartProps, type LineSeries } from "@ovr/ui/components/line-chart";
import { SegmentLegend } from "@ovr/ui/components/segmented-progress";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { formatCommitSha } from "@/lib/components/builds-section/formatCommitSha";
import { ButtonLink } from "@/lib/components/button-link/ButtonLink";
import { CardSurface } from "@/lib/components/card-link/CardSurface";
import { orpc } from "@/lib/orpc/client";
import { useSnapshotPreferences } from "@/lib/providers/SnapshotPreferencesProvider";
import { DURATION_TICKS_MS, formatDuration, getDateFormatter } from "@/lib/utils/date";

const TICK_COUNT = 4;

type DurationKey = "snapshot" | "median";

const getSeries = (viewportName: string): (LineSeries & { key: DurationKey })[] => [
  { key: "snapshot", label: "snapshot", color: "blue" },
  { key: "median", label: viewportName, color: "gray" },
];

const getValues = ({
  captureDurationMs,
  medianCaptureDurationMs,
}: SnapshotDurationHistoryEntrySchema): Record<DurationKey, number | undefined> => ({
  snapshot: captureDurationMs,
  median: medianCaptureDurationMs ?? undefined,
});

type SnapshotDurationHistoryProps = Omit<SnapshotDurationCardProps, "align"> & {
  entries: SnapshotDurationHistoryEntrySchema[];
  isMarked: boolean;
};

const SnapshotDurationHistory = ({
  entries,
  projectId,
  snapshotId,
  viewportName,
  captureDurationMs,
  isMarked,
}: SnapshotDurationHistoryProps) => {
  const router = useRouter();
  const currentIndex = entries.findIndex(({ id }) => id === snapshotId);
  const [oldest] = entries;
  const currentValues: Record<DurationKey, number | undefined> = {
    snapshot: captureDurationMs ?? undefined,
    median: entries[currentIndex]?.medianCaptureDurationMs ?? undefined,
  };

  if (!oldest) {
    return <Typography variant="body-muted">no durations yet</Typography>;
  }

  const formatDate = getDateFormatter(new Date(oldest.createdAt));
  const tickInterval = Math.ceil(entries.length / TICK_COUNT);
  const series = getSeries(viewportName).filter(({ key }) =>
    entries.some((entry) => getValues(entry)[key] !== undefined),
  );

  const getTick = (index: number) => {
    const entry = entries[index];
    const isLabelled = index % tickInterval === Math.floor(tickInterval / 2);

    return entry && isLabelled ? formatDate(new Date(entry.createdAt)) : "";
  };

  const getHref = ({ id, buildId }: SnapshotDurationHistoryEntrySchema) =>
    `/projects/${projectId}/builds/${buildId}/snapshots/${id}`;

  const handlePointOpen: LineChartProps["onPointOpen"] = (index, event) => {
    const entry = entries[index];

    if (!entry) {
      return;
    }

    if (event.metaKey || event.ctrlKey) {
      window.open(getHref(entry), "_blank");
      return;
    }

    router.push(getHref(entry));
  };

  return (
    <div className="flex flex-col gap-3">
      {captureDurationMs === null ? (
        <Typography variant="body-muted">no duration in this build</Typography>
      ) : (
        <Typography variant="h1">{formatDuration(captureDurationMs)}</Typography>
      )}
      <LineChart
        label="duration"
        series={series}
        points={entries.map((entry, index) => ({
          tick: getTick(index) === getTick(index - tickInterval) ? "" : getTick(index),
          title: entry.buildName ?? formatCommitSha(entry.commitSha),
          values: getValues(entry),
          action: (
            <ButtonLink href={getHref(entry)} variant="outline" color="neutral" size="sm">
              view build
            </ButtonLink>
          ),
        }))}
        ticks={DURATION_TICKS_MS}
        formatValue={formatDuration}
        currentIndex={isMarked ? currentIndex : undefined}
        onPointOpen={handlePointOpen}
      />
      <SegmentLegend
        segments={series.map(({ key, ...segment }) => ({
          ...segment,
          count: currentValues[key],
        }))}
        formatCount={formatDuration}
      />
    </div>
  );
};

type SnapshotDurationCardProps = {
  projectId: string;
  snapshotId: string;
  viewportName: string;
  captureDurationMs: number | null;
  align: SnapshotHistoryAlign;
};

export const SnapshotDurationCard = ({
  projectId,
  snapshotId,
  viewportName,
  captureDurationMs,
  align,
}: SnapshotDurationCardProps) => {
  const titleId = useId();
  const { sidebarOpen } = useSnapshotPreferences();
  const { data, isError } = useQuery(
    orpc.snapshots.getDurationHistory.queryOptions({
      input: { snapshotId, align },
      enabled: sidebarOpen,
    }),
  );

  if (!data && !isError) {
    return <SnapshotDurationCardSkeleton />;
  }

  return (
    <CardSurface as="section" aria-labelledby={titleId}>
      <CardContent className="flex flex-col gap-1">
        <Typography id={titleId} as="h2">
          duration
        </Typography>
        {data ? (
          <SnapshotDurationHistory
            entries={data.snapshots}
            projectId={projectId}
            snapshotId={snapshotId}
            viewportName={viewportName}
            captureDurationMs={captureDurationMs}
            isMarked={align === "center"}
          />
        ) : (
          <Typography variant="body-muted">failed to load durations</Typography>
        )}
      </CardContent>
    </CardSurface>
  );
};

export const SnapshotDurationCardSkeleton = () => (
  <CardSurface aria-hidden>
    <CardContent className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <TypographySkeleton className="w-20" />
        <TypographySkeleton variant="h1" className="w-20" />
      </div>
      <Skeleton className="h-44" />
      <TypographySkeleton variant="caption" className="w-40" />
    </CardContent>
  </CardSurface>
);
