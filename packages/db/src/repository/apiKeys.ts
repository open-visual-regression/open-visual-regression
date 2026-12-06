import { count, desc, eq, sql, type SQL } from "drizzle-orm";

import { db } from "../db";
import { apikey, user } from "../schemas/auth";

type FindByProjectInput = {
  projectId: string;
  limit: number;
  offset: number;
};

type FindByOrganizationInput = {
  organizationId: string;
  limit: number;
  offset: number;
};

const findByMetadata = async (filter: SQL, limit: number, offset: number) => {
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

export const findByProject = ({ projectId, limit, offset }: FindByProjectInput) =>
  findByMetadata(sql`${apikey.metadata}::jsonb ->> 'projectId' = ${projectId}`, limit, offset);

export const findByOrganization = ({ organizationId, limit, offset }: FindByOrganizationInput) =>
  findByMetadata(
    sql`${apikey.metadata}::jsonb ->> 'organizationId' = ${organizationId}`,
    limit,
    offset,
  );

export type FindByProjectResult = Awaited<ReturnType<typeof findByProject>>;

export type ApiKeyDbSchema = FindByProjectResult["apiKeys"][number];
