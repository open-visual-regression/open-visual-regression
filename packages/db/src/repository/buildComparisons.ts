import { eq } from "drizzle-orm";

import { db, type DbClient } from "../db";
import { buildComparisons, type BuildComparisonFallbackReason } from "../schema";

type CreateInput = typeof buildComparisons.$inferInsert & { tx?: DbClient };

export const create = async ({ tx = db, ...values }: CreateInput) => {
  const [comparison] = await tx.insert(buildComparisons).values(values).returning();
  return comparison;
};

export const findByBuild = (buildId: string) =>
  db.query.buildComparisons.findFirst({
    where: (buildComparisons, { eq }) => eq(buildComparisons.buildId, buildId),
  });

export type BuildComparisonDbSchema = NonNullable<Awaited<ReturnType<typeof findByBuild>>>;

export type ComparisonChoice =
  | { comparisonBuildId: string }
  | { fallbackReason: BuildComparisonFallbackReason };

export const resolve = async (
  buildId: string,
  choice: ComparisonChoice,
  tx: DbClient = db,
): Promise<void> => {
  await tx
    .update(buildComparisons)
    .set({ status: "resolved", ...choice })
    .where(eq(buildComparisons.buildId, buildId));
};
