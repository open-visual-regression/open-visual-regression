import type { CaptureDurationPercentiles } from "@ovr/api/contracts/snapshots";

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_COUNT = 30;

type DayPercentiles = CaptureDurationPercentiles & { day: string | null };

const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const getFirstCaptureDurationDay = () => toDay(Date.now() - (DAY_COUNT - 1) * DAY_MS);

export const fillCaptureDurationDays = (firstDay: string, rows: DayPercentiles[]) =>
  Array.from({ length: DAY_COUNT }, (_, index) => {
    const startMs = Date.parse(firstDay) + index * DAY_MS;

    return {
      startsAt: new Date(startMs).toISOString(),
      percentiles: rows.find(({ day }) => day === toDay(startMs)) ?? null,
    };
  });
