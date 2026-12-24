import type { TimeBuckets } from "@ovr/db/timeBucket";

const BUCKET_HOURS = 1;
const BUCKET_MS = BUCKET_HOURS * 60 * 60 * 1000;
const BUCKET_COUNT = (3 * 24) / BUCKET_HOURS;

type StatusCount<T extends string> = {
  startsAt: string;
  status: T;
  count: number;
};

export const getThroughputBuckets = (): TimeBuckets => {
  const currentBucketMs = Math.floor(Date.now() / BUCKET_MS) * BUCKET_MS;

  return {
    since: new Date(currentBucketMs - (BUCKET_COUNT - 1) * BUCKET_MS).toISOString(),
    hours: BUCKET_HOURS,
  };
};

export const fillThroughputBuckets = <T extends string>(
  { since }: TimeBuckets,
  rows: StatusCount<T>[],
) =>
  Array.from({ length: BUCKET_COUNT }, (_, index) => {
    const startMs = Date.parse(since) + index * BUCKET_MS;

    return {
      startsAt: new Date(startMs).toISOString(),
      endsAt: new Date(startMs + BUCKET_MS).toISOString(),
      counts: rows
        .filter(({ startsAt }) => Date.parse(startsAt) === startMs)
        .map(({ status, count }) => ({ status, count })),
    };
  });
