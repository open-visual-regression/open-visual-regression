import { scim as scimPlugin } from "@better-auth/scim";
import type { DBTransactionAdapter } from "better-auth";

import { TRUSTED_PROXY_PROVIDER_ID } from "./trustedProxy";

type Database = Pick<DBTransactionAdapter, "findOne">;

const findAccount = (database: Database, externalId: string) =>
  database.findOne<{ userId: string }>({
    model: "account",
    where: [
      { field: "providerId", value: TRUSTED_PROXY_PROVIDER_ID },
      { field: "accountId", value: externalId },
    ],
  });

export const scim = (token: string) =>
  scimPlugin({
    connections: [{ id: "scim", credentials: [{ id: "token", type: "bearer", token }] }],
    identity: {
      resolveUser: async ({ resource }, { database }) => {
        const account = resource.externalId
          ? await findAccount(database, resource.externalId)
          : null;

        if (account) {
          return { action: "link", userId: account.userId, profile: "preserve" };
        }

        const user = await database.findOne<{ id: string }>({
          model: "user",
          where: [{ field: "email", value: resource.primaryEmail.toLowerCase() }],
        });

        return user
          ? { action: "link", userId: user.id, profile: "preserve" }
          : { action: "create" };
      },
      reconcileUser: async ({ userId, active }, { database }) => {
        await database.update({
          model: "user",
          where: [{ field: "id", value: userId }],
          update: { banned: !active },
        });

        const scimUser = await database.findOne<{ externalId: string | null }>({
          model: "scimUser",
          where: [{ field: "userId", value: userId }],
        });

        if (!scimUser?.externalId || (await findAccount(database, scimUser.externalId))) {
          return;
        }

        const now = new Date();

        await database.create({
          model: "account",
          data: {
            providerId: TRUSTED_PROXY_PROVIDER_ID,
            accountId: scimUser.externalId,
            userId,
            createdAt: now,
            updatedAt: now,
          },
        });
      },
    },
  });
