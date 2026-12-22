"use server";

import { ORPCError } from "@orpc/client";

import { dbClient } from "@ovr/db/client";

import { authServerClient } from "../auth";
import { localAuthMiddleware, unauthenticatedMiddleware } from "./middleware";
import { os } from "./os";

export const getInvitation = os.invitations.getInvitation
  .use(localAuthMiddleware)
  .handler(async ({ input }) => {
    const invitation = await dbClient.users.findInvitationById(input.invitationId);

    if (!invitation || invitation.status !== "pending" || invitation.expiresAt < new Date()) {
      throw new ORPCError("NOT_FOUND", {
        message: "this invitation has expired or is no longer valid",
      });
    }

    return {
      email: invitation.email,
      organizationName: invitation.organization.name,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    };
  })
  .actionable();

export const acceptInvitation = os.invitations.acceptInvitation
  .use(localAuthMiddleware)
  .use(unauthenticatedMiddleware)
  .handler(async ({ input }) => {
    const invitation = await dbClient.users.findInvitationById(input.invitationId);

    if (!invitation || invitation.status !== "pending" || invitation.expiresAt < new Date()) {
      throw new ORPCError("BAD_REQUEST", {
        message: "this invitation has expired or is no longer valid",
      });
    }

    // An earlier attempt to accept can fail after creating the account, and removing a member
    // keeps theirs.
    const existingUser = await dbClient.users.findByEmail(invitation.email);

    if (existingUser) {
      const membership = await dbClient.organizations.findMembership({
        userId: existingUser.id,
        organizationId: invitation.organizationId,
      });

      if (membership) {
        throw new ORPCError("BAD_REQUEST", {
          message: "this email already belongs to a member. sign in instead",
        });
      }

      // Before signing in, because the session cookie caches the role.
      await authServerClient.resetRole(existingUser.id);
    } else {
      const [createUserError] = await authServerClient.createUser({
        name: input.name,
        email: invitation.email,
        password: input.password,
      });

      if (createUserError) {
        throw new ORPCError("BAD_REQUEST", { message: createUserError.message });
      }
    }

    const signInResponse = await authServerClient.signInEmail({
      email: invitation.email,
      password: input.password,
    });

    if (!signInResponse.ok) {
      throw new ORPCError("BAD_REQUEST", {
        message: "this email already has an account. enter its password to join",
      });
    }

    const sessionCookie = signInResponse.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    const sessionHeaders = new Headers({ cookie: sessionCookie });

    const [acceptError] = await authServerClient.acceptInvitation({
      invitationId: input.invitationId,
      headers: sessionHeaders,
    });

    if (acceptError) {
      // Someone who is signed in can't accept an invitation, so they couldn't try again.
      await authServerClient.signOut({ headers: sessionHeaders });
      throw new ORPCError("BAD_REQUEST", { message: acceptError.message });
    }
  })
  .actionable();
