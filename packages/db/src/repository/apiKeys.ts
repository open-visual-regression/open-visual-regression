import { count, desc, eq, sql } from "drizzle-orm";

import { db } from "../db";
import { apikey, user } from "../schemas/auth";

type FindByOrganizationInput = {
  organizationId: string;
  limit: number;
  offset: number;
};

export const findByOrganization = async ({
  organizationId,
  limit,
  offset,
}: FindByOrganizationInput) => {
  const filter = sql`${apikey.metadata}::jsonb ->> 'organizationId' = ${organizationId}`;
  const [apiKeys, [totalResult]] = await Promise.all([
    db
      .select({
        id: apikey.id,
        name: apikey.name,
        prefix: apikey.prefix,
        ownerName: user.name,
        createdAt: apikey.createdAt,
        lastRequest: apikey.lastRequest,
      })
      .from(apikey)
      .innerJoin(user, eq(apikey.referenceId, user.id))
      .where(filter)
      .orderBy(desc(apikey.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(apikey).where(filter),
  ]);

  return { apiKeys, total: totalResult?.count ?? 0 };
};

export type ApiKeyDbSchema = Awaited<ReturnType<typeof findByOrganization>>["apiKeys"][number];
