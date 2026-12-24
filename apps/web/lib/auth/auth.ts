"server only";

import { apiKey } from "@better-auth/api-key";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, userAc } from "better-auth/plugins/admin/access";

import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import * as schema from "@ovr/db/schema";
import { createLogger } from "@ovr/logger";

import { getAuthConfig } from "./config";
import { scim } from "./scim";
import { API_KEY_PREFIX } from "./tokens";
import { trustedProxy as trustedProxyPlugin } from "./trustedProxy";

const authLogger = createLogger("auth");

const config = getAuthConfig();

const trustedProxy = config.mode === "trusted-proxy";

const scimPlugins = trustedProxy && config.scimToken ? [scim(config.scimToken)] : [];

const ac = createAccessControl(defaultStatements);

const roles = {
  admin: ac.newRole(adminAc.statements),
  reviewer: ac.newRole(userAc.statements),
  viewer: ac.newRole(userAc.statements),
};

export const auth = betterAuth({
  logger: {
    log: (level, message, ...args) => {
      const err = args.find((arg) => arg instanceof Error);
      const rest = args.filter((arg) => arg !== err);

      authLogger[level]({ ...(err && { err }), ...(rest.length > 0 && { args: rest }) }, message);
    },
  },
  emailAndPassword: {
    enabled: !trustedProxy,
    disableSignUp: true,
  },
  account: {
    accountLinking: {
      requireLocalEmailVerified: !trustedProxy,
    },
  },
  user: {
    changeEmail: {
      enabled: true,
      updateEmailWithoutVerification: true,
    },
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
    transaction: true,
  }),
  rateLimit: {
    customRules: { "/scim/**": false },
  },
  plugins: [
    admin({ ac, roles, defaultRole: "reviewer" }),
    apiKey({
      defaultPrefix: API_KEY_PREFIX,
      enableMetadata: true,
      rateLimit: { enabled: false },
      permissions: { defaultPermissions: { builds: ["write"] } },
    }),
    organization({
      requireEmailVerificationOnInvitation: false,
      organizationHooks: {
        afterRemoveMember: async ({ user }) => {
          const { internalAdapter } = await auth.$context;
          await internalAdapter.deleteUserSessions(user.id);
        },
      },
    }),
    trustedProxyPlugin(),
    ...scimPlugins,
    nextCookies(),
  ],
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  baseURL: process.env.BASE_URL ?? "http://localhost:3000",
  trustedOrigins: [process.env.BASE_URL ?? "http://localhost:3000"],
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/get-session") {
        return;
      }

      const session = ctx.context.returned as { user: User } | null;

      if (session?.user && !(await dbClient.organizations.isMember(session.user.id))) {
        return ctx.json(null);
      }
    }),
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session, ctx) => {
          // Accepting an invitation signs in without headers, before the membership exists.
          const isLogin = ctx?.path === "/sign-in/email" && ctx.headers !== undefined;

          if (isLogin && !(await dbClient.organizations.isMember(session.userId))) {
            throw new APIError("FORBIDDEN", {
              message: "this account no longer has access. ask an admin to invite you again",
            });
          }

          const organization = await dbClient.organizations.getOrganization();
          return { data: { ...session, activeOrganizationId: organization?.id } };
        },
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session.session;
export type User = typeof auth.$Infer.Session.user;
