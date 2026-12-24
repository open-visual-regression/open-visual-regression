import { type AnyColumn, sql } from "drizzle-orm";

export type TimeBuckets = {
  since: string;
  hours: number;
};

export const timeBucket = <T extends AnyColumn>(column: T, { since, hours }: TimeBuckets) =>
  sql`date_bin(make_interval(hours => ${hours}), ${column}, ${since}::timestamp)`
    .mapWith(column)
    .as("bucket");
