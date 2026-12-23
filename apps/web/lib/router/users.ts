"use server";

import { ORPCError } from "@orpc/client";

import { dbClient } from "@ovr/db/client";

import { authServerClient } from "../auth";
import { usesTrustedProxy } from "../auth/config";
import { authenticatedMiddleware, adminMiddleware, localAuthMiddleware } from "./middleware";
import { os } from "./os";

export const list = os.users.list
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .handler(async ({ input, context }) => {
    const { search, sortBy = "name", sortDirection = "asc", limit = 50, cursor } = input ?? {};

    const { rows, total, nextCursor } = await dbClient.users.findAllUsers({
      organizationId: context.organizationId,
      search,
      sortBy,
      sortDirection,
      limit,
      cursor,
    });

    const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";

    return {
      users: rows.map((row) =>
        row.status === "active"
          ? {
              id: row.id,
              name: row.name,
              email: row.email,
              role: row.role,
              status: "active" as const,
              createdAt: row.createdAt,
            }
          : {
              id: row.id,
              name: row.name,
              email: row.email,
              role: row.role,
              status: "invited" as const,
              createdAt: row.createdAt,
              invitationUrl: `${baseUrl}/invitations/${row.id}`,
            },
      ),
      total,
      nextCursor,
    };
  })
  .actionable();

export const invite = os.users.invite
  .use(localAuthMiddleware)
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .handler(async ({ input, context }) => {
    const [error, invitation] = await authServerClient.createInvitation({
      email: input.email,
      organizationId: context.organizationId,
      headers: context.headers,
    });

    if (error) {
      throw new ORPCError("BAD_REQUEST", { message: error.message });
    }

    const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";

    return { invitationUrl: `${baseUrl}/invitations/${invitation.id}` };
  })
  .actionable();

export const remove = os.users.remove
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .handler(async ({ input, context }) => {
    const activeUsers = input.users.filter((user) => user.status === "active");
    const invitedUsers = input.users.filter((user) => user.status === "invited");

    if (activeUsers.length > 0 && usesTrustedProxy()) {
      throw new ORPCError("FORBIDDEN", { message: "this is managed by your identity provider" });
    }

    if (activeUsers.some((user) => user.email === context.user.email)) {
      throw new ORPCError("BAD_REQUEST", { message: "you cannot remove yourself" });
    }

    const [results] = await Promise.all([
      Promise.all(
        activeUsers.map((user) =>
          authServerClient.removeMember({
            email: user.email,
            organizationId: context.organizationId,
            headers: context.headers,
          }),
        ),
      ),
      // better-auth only lets organization owners and admins cancel an invitation, and admins who
      // joined through SSO are plain members.
      dbClient.users.cancelInvitations({
        ids: invitedUsers.map((user) => user.invitationId),
        organizationId: context.organizationId,
      }),
    ]);

    const [error] = results.find(([error]) => error) ?? [];

    if (error) {
      throw new ORPCError("BAD_REQUEST", { message: error.message });
    }
  })
  .actionable();

export const changeRole = os.users.changeRole
  .use(localAuthMiddleware)
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .handler(async ({ input, context }) => {
    if (input.userId === context.user.id) {
      throw new ORPCError("FORBIDDEN", { message: "you cannot change your own role" });
    }

    const [error] = await authServerClient.setRole({
      userId: input.userId,
      role: input.role,
      headers: context.headers,
    });

    if (error) {
      throw new ORPCError("BAD_REQUEST", { message: error.message });
    }
  })
  .actionable();
