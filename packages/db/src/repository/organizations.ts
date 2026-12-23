import { and, eq, inArray } from "drizzle-orm";

import { db } from "../db";
import { member, organization } from "../schemas/auth";

export const getOrganization = () => db.query.organization.findFirst();

export const findAll = () => db.query.organization.findMany({ columns: { id: true } });

type FindMembershipInput = {
  userId: string;
  organizationId: string;
};

export const findMembership = ({ userId, organizationId }: FindMembershipInput) =>
  db.query.member.findFirst({
    where: and(eq(member.userId, userId), eq(member.organizationId, organizationId)),
    columns: { id: true },
  });

export const isMember = async (userId: string): Promise<boolean> => {
  const [row] = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(
        eq(member.userId, userId),
        inArray(
          member.organizationId,
          db.select({ id: organization.id }).from(organization).limit(1),
        ),
      ),
    );

  return row !== undefined;
};
