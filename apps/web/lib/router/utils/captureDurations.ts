import type { CaptureDurationPercentiles } from "@ovr/api/contracts/snapshots";
import type { TimeBuckets } from "@ovr/db/timeBucket";

const DAY_HOURS = 24;
const DAY_MS = DAY_HOURS * 60 * 60 * 1000;
const DAY_COUNT = 30;

type DailyPercentiles = CaptureDurationPercentiles & { startsAt: string };

type CaptureDurationBuckets = {
  daily: TimeBuckets;
  overall: TimeBuckets;
};

export const getCaptureDurationBuckets = (): CaptureDurationBuckets => {
  const todayMs = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  const since = new Date(todayMs - (DAY_COUNT - 1) * DAY_MS).toISOString();

  return {
    daily: { since, hours: DAY_HOURS },
    overall: { since, hours: DAY_COUNT * DAY_HOURS },
  };
};

export const fillCaptureDurationDays = ({ since }: TimeBuckets, rows: DailyPercentiles[]) =>
  Array.from({ length: DAY_COUNT }, (_, index) => {
    const startMs = Date.parse(since) + index * DAY_MS;

    return {
      startsAt: new Date(startMs).toISOString(),
      percentiles: rows.find(({ startsAt }) => Date.parse(startsAt) === startMs) ?? null,
    };
  });
