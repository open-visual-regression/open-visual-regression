import { and, asc, count, desc, eq, ilike, inArray, or, type SQL, sql } from "drizzle-orm";
import { type PgColumn, unionAll } from "drizzle-orm/pg-core";

import { db } from "../db";
import { invitation, member, user } from "../schemas/auth";

export const getUserCount = async (): Promise<number> => {
  const [row] = await db.select({ count: count() }).from(user);
  return row?.count ?? 0;
};

export const findByEmail = (email: string) =>
  db.query.user.findFirst({ where: eq(user.email, email) });

export const findById = (id: string) => db.query.user.findFirst({ where: eq(user.id, id) });

export const findInvitationById = (id: string) =>
  db.query.invitation.findFirst({ where: eq(invitation.id, id), with: { organization: true } });

type CancelInvitationsInput = {
  ids: string[];
  organizationId: string;
};

export const cancelInvitations = ({ ids, organizationId }: CancelInvitationsInput) =>
  db
    .update(invitation)
    .set({ status: "canceled" })
    .where(
      and(
        inArray(invitation.id, ids),
        eq(invitation.organizationId, organizationId),
        eq(invitation.status, "pending"),
      ),
    );

export const cancelAllInvitations = () =>
  db.update(invitation).set({ status: "canceled" }).where(eq(invitation.status, "pending"));

export type UsersSortField = "name" | "email" | "createdAt" | "status";

export type SortDirection = "asc" | "desc";

export type UsersCursor = {
  sortKey: string;
  id: string;
};

type FindAllUsersInput = {
  organizationId: string;
  search?: string;
  sortBy?: UsersSortField;
  sortDirection?: SortDirection;
  limit: number;
  cursor?: UsersCursor;
};

type UserStatus = "active" | "deactivated" | "invited";

type SortColumns = {
  name: PgColumn;
  email: PgColumn;
  createdAt: PgColumn;
  status: SQL<UserStatus>;
};

export const findAllUsers = async ({
  organizationId,
  search,
  sortBy = "name",
  sortDirection = "asc",
  limit,
  cursor,
}: FindAllUsersInput) => {
  const activeFilter = and(
    eq(member.organizationId, organizationId),
    search ? or(ilike(user.name, `%${search}%`), ilike(user.email, `%${search}%`)) : undefined,
  );

  const invitedFilter = and(
    eq(invitation.organizationId, organizationId),
    eq(invitation.status, "pending"),
    search ? ilike(invitation.email, `%${search}%`) : undefined,
  );

  const memberStatus = sql<UserStatus>`case when ${user.banned} then 'deactivated' else 'active' end`;
  const invitedStatus = sql<UserStatus>`'invited'`;

  const buildSortKey = (column: SortColumns) => {
    switch (sortBy) {
      case "email":
        return sql<string>`lower(${column.email})`;
      case "createdAt":
        return sql<string>`${column.createdAt}::text`;
      case "status":
        return sql<string>`(${column.status})::text`;
      default:
        return sql<string>`lower(${column.name})`;
    }
  };

  // Keyset pagination on (sortKey, id), matching the union's sort order. The id breaks ties
  // between users with the same sort key, so no row is skipped or repeated between pages.
  const buildCursorFilter = (sortKey: SQL<string>, id: PgColumn) => {
    if (!cursor) {
      return undefined;
    }

    return sortDirection === "asc"
      ? sql`(${sortKey}, ${id}) > (${cursor.sortKey}::text, ${cursor.id}::text)`
      : sql`(${sortKey}, ${id}) < (${cursor.sortKey}::text, ${cursor.id}::text)`;
  };

  const activeSortKey = buildSortKey({
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    status: memberStatus,
  });

  const invitedSortKey = buildSortKey({
    name: invitation.email,
    email: invitation.email,
    createdAt: invitation.createdAt,
    status: invitedStatus,
  });

  const activeUsers = db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: memberStatus.as("status"),
      createdAt: user.createdAt,
      sortKey: activeSortKey.as("sort_key"),
    })
    .from(user)
    .innerJoin(member, eq(member.userId, user.id))
    .where(and(activeFilter, buildCursorFilter(activeSortKey, user.id)))
    .groupBy(user.id);

  const invitedUsers = db
    .select({
      id: invitation.id,
      name: invitation.email,
      email: invitation.email,
      role: invitation.role,
      status: invitedStatus.as("status"),
      createdAt: invitation.createdAt,
      sortKey: invitedSortKey.as("sort_key"),
    })
    .from(invitation)
    .where(and(invitedFilter, buildCursorFilter(invitedSortKey, invitation.id)));

  const orderFn = sortDirection === "asc" ? asc : desc;
  const sortKeyColumn = sql.identifier("sort_key");
  const idColumn = sql.identifier("id");

  const [rows, [activeCount], [invitedCount]] = await Promise.all([
    unionAll(activeUsers, invitedUsers)
      .orderBy(orderFn(sortKeyColumn), orderFn(idColumn))
      .limit(limit + 1),
    db
      .select({ count: count() })
      .from(user)
      .innerJoin(member, eq(member.userId, user.id))
      .where(activeFilter),
    db.select({ count: count() }).from(invitation).where(invitedFilter),
  ]);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows.at(-1);
  const nextCursor = hasMore && lastRow ? { sortKey: lastRow.sortKey, id: lastRow.id } : null;

  return {
    rows: pageRows,
    total: (activeCount?.count ?? 0) + (invitedCount?.count ?? 0),
    nextCursor,
  };
};

export type FindAllUsersResult = Awaited<ReturnType<typeof findAllUsers>>;

export type UserDbSchema = FindAllUsersResult["rows"][number];
