"server only";

import { apiKey } from "@better-auth/api-key";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, userAc } from "better-auth/plugins/admin/access";

import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import * as schema from "@ovr/db/schema";
import { createLogger } from "@ovr/logger";

import { usesTrustedProxy } from "./config";
import { API_KEY_PREFIX } from "./tokens";
import { trustedProxy as trustedProxyPlugin } from "./trustedProxy";

const authLogger = createLogger("auth");

export const LOCAL_AUTH_PATHS = [
  "/sign-in/email",
  "/change-password",
  "/change-email",
  "/request-password-reset",
  "/reset-password",
  "/verify-password",
  "/admin/create-user",
  "/admin/remove-user",
  "/admin/set-role",
  "/admin/set-user-password",
  "/admin/update-user",
  "/organization/create",
  "/organization/invite-member",
  "/organization/accept-invitation",
  "/organization/reject-invitation",
  "/organization/cancel-invitation",
  "/organization/remove-member",
  "/organization/update-member-role",
  "/organization/leave",
];

const NON_MEMBER_PATHS = [
  "/get-session",
  "/sign-in/email",
  "/sign-in/trusted-proxy",
  "/sign-out",
  "/organization/accept-invitation",
];

const trustedProxy = usesTrustedProxy();

const ac = createAccessControl(defaultStatements);

const roles = {
  admin: ac.newRole(adminAc.statements),
  reviewer: ac.newRole(userAc.statements),
  viewer: ac.newRole(userAc.statements),
};

export const auth = betterAuth({
  logger: {
    log: (level, message, ...args) => authLogger[level](args.length > 0 ? { args } : {}, message),
  },
  emailAndPassword: {
    enabled: !trustedProxy,
    disableSignUp: true,
  },
  disabledPaths: trustedProxy ? LOCAL_AUTH_PATHS : [],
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
  }),
  plugins: [
    admin({ ac, roles, defaultRole: "reviewer" }),
    apiKey({
      defaultPrefix: API_KEY_PREFIX,
      enableMetadata: true,
      rateLimit: { enabled: false },
      permissions: { defaultPermissions: { builds: ["write"] } },
    }),
    organization({
      allowUserToCreateOrganization: false,
      requireEmailVerificationOnInvitation: false,
      organizationHooks: {
        afterRemoveMember: async ({ user }) => {
          const { internalAdapter } = await auth.$context;
          await internalAdapter.deleteUserSessions(user.id);
        },
      },
    }),
    trustedProxyPlugin(),
    nextCookies(),
  ],
  rateLimit: {
    window: 60,
    max: 100,
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  baseURL: process.env.BASE_URL ?? "http://localhost:3000",
  trustedOrigins: [process.env.BASE_URL ?? "http://localhost:3000"],
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (NON_MEMBER_PATHS.includes(ctx.path)) {
        return;
      }

      const session = await getSessionFromCtx(ctx, {
        disableCookieCache: true,
        disableRefresh: true,
      });

      if (session && !(await dbClient.organizations.isMember(session.user.id))) {
        throw new APIError("FORBIDDEN");
      }
    }),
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
          // Accepting an invitation signs in on the server, without a request, before the
          // membership exists.
          const isLogin = ctx?.path === "/sign-in/email" && ctx.request !== undefined;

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
