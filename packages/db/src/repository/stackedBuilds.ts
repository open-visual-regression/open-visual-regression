import { eq } from "drizzle-orm";

import { db, type DbClient } from "../db";
import { stackedBuilds, type StackedBuildFallbackReason } from "../schema";

type CreateInput = typeof stackedBuilds.$inferInsert & { tx?: DbClient };

export const create = async ({ tx = db, ...values }: CreateInput) => {
  const [stackedBuild] = await tx.insert(stackedBuilds).values(values).returning();
  return stackedBuild;
};

export const findByBuild = (buildId: string) =>
  db.query.stackedBuilds.findFirst({
    where: (stackedBuilds, { eq }) => eq(stackedBuilds.buildId, buildId),
  });

export type StackedBuildDbSchema = NonNullable<Awaited<ReturnType<typeof findByBuild>>>;

export type ComparedBuildChoice =
  | { comparedBuildId: string }
  | { fallbackReason: StackedBuildFallbackReason };

export const resolve = async (
  buildId: string,
  choice: ComparedBuildChoice,
  tx: DbClient = db,
): Promise<void> => {
  await tx
    .update(stackedBuilds)
    .set({ status: "resolved", ...choice })
    .where(eq(stackedBuilds.buildId, buildId));
};
