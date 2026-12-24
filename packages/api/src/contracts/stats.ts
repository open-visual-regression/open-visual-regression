import { oc } from "@orpc/contract";
import { z } from "zod";

export const getPastDayStatsOutputSchema = z.object({
  buildCount: z.number().int().nonnegative(),
  snapshotCount: z.number().int().nonnegative(),
});

export type PastDayStatsSchema = z.infer<typeof getPastDayStatsOutputSchema>;

export const getPastDayStatsContract = oc.output(getPastDayStatsOutputSchema);

export const contract = {
  getPastDay: getPastDayStatsContract,
} as const;
