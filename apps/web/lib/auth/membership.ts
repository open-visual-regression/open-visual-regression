"server only";

import { dbClient } from "@ovr/db/client";

export const isMember = async (userId: string) => {
  const organization = await dbClient.organizations.getOrganization();

  if (!organization) {
    return false;
  }

  const membership = await dbClient.organizations.findMembership({
    userId,
    organizationId: organization.id,
  });

  return membership !== undefined;
};
