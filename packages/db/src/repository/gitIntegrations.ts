import { eq } from "drizzle-orm";

import { db } from "../db";
import { gitIntegrations } from "../schema";

export const findByProject = (projectId: string) =>
  db.query.gitIntegrations.findFirst({
    where: (gitIntegrations, { eq }) => eq(gitIntegrations.projectId, projectId),
  });

type UpsertInput = {
  projectId: string;
  provider: typeof gitIntegrations.$inferInsert.provider;
  repoIdentifier: string;
  authType: typeof gitIntegrations.$inferInsert.authType & {};
  checkContext: string;
};

export const upsert = async (values: UpsertInput) => {
  const [integration] = await db
    .insert(gitIntegrations)
    .values(values)
    .onConflictDoUpdate({
      target: gitIntegrations.projectId,
      set: {
        provider: values.provider,
        repoIdentifier: values.repoIdentifier,
        authType: values.authType,
        checkContext: values.checkContext,
      },
    })
    .returning();
  return integration;
};

export const setStatusChecksEnabled = async (projectId: string, enabled: boolean) => {
  const [integration] = await db
    .update(gitIntegrations)
    .set({ statusChecksEnabled: enabled })
    .where(eq(gitIntegrations.projectId, projectId))
    .returning();
  return integration;
};

export const remove = async (projectId: string) => {
  await db.delete(gitIntegrations).where(eq(gitIntegrations.projectId, projectId));
};

export type GitIntegrationDbSchema = NonNullable<Awaited<ReturnType<typeof findByProject>>>;
