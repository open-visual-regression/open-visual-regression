import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { member, session, user } from "@ovr/db/schema";
import { mocks } from "@ovr/mocks";

import { auth } from "@/lib/auth/auth";
import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const TEST_PASSWORD = "securepass123";

const inviteUser = async (email: string) => {
  const [, result] = await serverClient.users.invite({ email });

  return result!.invitationUrl.split("/").at(-1)!;
};

const acceptAsInvitee = async (invitationId: string, password = TEST_PASSWORD) => {
  vi.mocked(headers).mockResolvedValue(new Headers());

  return serverClient.invitations.acceptInvitation({
    invitationId,
    name: "Invited User",
    password,
  });
};

const createAccount = (email: string, role: "admin" | "reviewer" = "reviewer") =>
  auth.api.createUser({ body: { name: "Former Member", email, password: TEST_PASSWORD, role } });

// Better Auth allows 100 members in an organization.
const fillOrganization = async () => {
  const organization = await dbClient.organizations.getOrganization();
  const users = await db
    .insert(user)
    .values(Array.from({ length: 100 }, () => mocks.user.generateAuthUser()))
    .returning();
  await db.insert(member).values(
    users.map(({ id }) => ({
      id: randomUUID(),
      organizationId: organization!.id,
      userId: id,
      createdAt: new Date(),
    })),
  );
};

const findOrganizationUsers = async () => {
  const organization = await dbClient.organizations.getOrganization();
  const { rows } = await dbClient.users.findAllUsers({
    organizationId: organization!.id,
    limit: 50,
  });

  return rows;
};

describe("invitations", () => {
  describe("acceptInvitation", () => {
    test("should accept a pending invitation", async ({ admin: _ }) => {
      const invitationId = await inviteUser("accept-invitation@example.com");

      const [error] = await acceptAsInvitee(invitationId);

      expect(error).toBeNull();
    });

    test("should join the invited user to the organization", async ({ admin: _ }) => {
      const invitationId = await inviteUser("new-member@example.com");

      await acceptAsInvitee(invitationId);

      expect(await findOrganizationUsers()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ email: "new-member@example.com", status: "active" }),
        ]),
      );
    });

    test("should not leave an account without a membership behind", async ({ admin: _ }) => {
      const invitationId = await inviteUser("no-orphan@example.com");

      await acceptAsInvitee(invitationId);

      const account = await dbClient.users.findByEmail("no-orphan@example.com");
      const organizationUsers = await findOrganizationUsers();

      expect(account).not.toBeUndefined();
      expect(organizationUsers).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: account!.id, status: "active" })]),
      );
    });

    test("should let an email that already has an account join with its password", async ({
      admin: _,
    }) => {
      const account = await createAccount("has-account@example.com");
      const invitationId = await inviteUser("has-account@example.com");

      const [error] = await acceptAsInvitee(invitationId);

      expect(error).toBeNull();
      expect(await findOrganizationUsers()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: account.user.id, status: "active" }),
        ]),
      );
    });

    test("should return BAD_REQUEST when the password is not the existing account's", async ({
      admin: _,
    }) => {
      await createAccount("wrong-password@example.com");
      const invitationId = await inviteUser("wrong-password@example.com");

      const [error] = await acceptAsInvitee(invitationId, "not-the-password");

      expect(error).toMatchObject({
        code: "BAD_REQUEST",
        message: "this email already has an account. enter its password to join",
      });
    });

    test("should join a former admin as a reviewer", async ({ admin: _ }) => {
      await createAccount("former-admin@example.com", "admin");
      const invitationId = await inviteUser("former-admin@example.com");

      await acceptAsInvitee(invitationId);

      expect(await dbClient.users.findByEmail("former-admin@example.com")).toMatchObject({
        role: "reviewer",
      });
    });

    test("should not leave the invited user signed in when the organization is full", async ({
      admin: _,
    }) => {
      const invitationId = await inviteUser("organization-full@example.com");
      await fillOrganization();

      const [error] = await acceptAsInvitee(invitationId);

      const account = await dbClient.users.findByEmail("organization-full@example.com");
      expect(error?.code).toBe("BAD_REQUEST");
      expect(await db.query.session.findFirst({ where: eq(session.userId, account!.id) })).toBe(
        undefined,
      );
    });

    test("should return BAD_REQUEST when a member has since changed their email to the invited one", async ({
      admin,
    }) => {
      const invitationId = await inviteUser("changed-email@example.com");
      await db
        .update(user)
        .set({ email: "changed-email@example.com" })
        .where(eq(user.id, admin.id));

      const [error] = await acceptAsInvitee(invitationId);

      expect(error?.code).toBe("BAD_REQUEST");
      expect(await dbClient.users.findById(admin.id)).toMatchObject({ role: "admin" });
    });

    test("should return BAD_REQUEST when the invitation is no longer valid", async ({
      admin: _,
    }) => {
      const [error] = await acceptAsInvitee("00000000-0000-0000-0000-000000000000");

      expect(error?.code).toBe("BAD_REQUEST");
    });
  });
});
