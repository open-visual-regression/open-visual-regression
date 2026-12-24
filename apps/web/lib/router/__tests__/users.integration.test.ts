import { convertSetCookieToCookie } from "better-auth/test";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { vi } from "vitest";

import type { UsersCursor } from "@ovr/api/contracts/users";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { member, session } from "@ovr/db/schema";
import { mocks } from "@ovr/mocks";

import { auth } from "@/lib/auth/auth";
import { TRUSTED_PROXY_PROVIDER_ID } from "@/lib/auth/trustedProxy";
import { serverClient } from "@/lib/router";
import { test, describe, expect, type IdentityProvider } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const TEST_PASSWORD = "securepass123";

const signIn = async (email: string) => {
  const response = await auth.api.signInEmail({
    body: { email, password: TEST_PASSWORD },
    asResponse: true,
  });
  vi.mocked(headers).mockResolvedValue(convertSetCookieToCookie(response.headers));
};

const forwardAdminIdentity = async (userId: string, identityProvider: IdentityProvider) => {
  vi.stubEnv("OVR_AUTH_MODE", "trusted-proxy");
  vi.stubEnv("OVR_AUTH_PROXY_TOKEN_HEADER", "x-forwarded-id-token");
  vi.stubEnv("OVR_AUTH_PROXY_ISSUER", identityProvider.issuer);
  vi.stubEnv("OVR_AUTH_PROXY_JWKS_URL", identityProvider.jwksUrl);
  vi.stubEnv("OVR_AUTH_ROLE_GROUPS", JSON.stringify({ admin: ["ovr-admins"] }));
  const { internalAdapter } = await auth.$context;
  await internalAdapter.linkAccount({
    providerId: TRUSTED_PROXY_PROVIDER_ID,
    accountId: "jane",
    userId,
  });
  const requestHeaders = new Headers(await headers());
  requestHeaders.set(
    "x-forwarded-id-token",
    await identityProvider.signToken({ groups: ["ovr-admins"] }),
  );
  vi.mocked(headers).mockResolvedValue(requestHeaders);
};

describe("users", () => {
  describe("list", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.users.list();
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.users.list();
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return the users for an admin", async ({ admin }) => {
      const [error, result] = await serverClient.users.list();

      expect(error).toBeNull();
      expect(result?.users).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: admin.id,
            name: admin.name,
            email: admin.email,
            role: "admin",
          }),
        ]),
      );
    });

    test("should mark existing members as active", async ({ admin }) => {
      const [, result] = await serverClient.users.list();

      expect(result?.users).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: admin.id, status: "active" })]),
      );
    });

    test("should include pending invitations with an invited status", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "pending@example.com" });

      const [, result] = await serverClient.users.list();

      expect(result?.users).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            email: "pending@example.com",
            status: "invited",
            invitationUrl: expect.stringMatching(/^http:\/\/localhost:3000\/invitations\/.+/),
          }),
        ]),
      );
    });

    test("should sort users and invitations by name", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "zzz-test@example.com" });
      await serverClient.users.invite({ email: "aaa-test@example.com" });

      const [, result] = await serverClient.users.list();

      const names = result?.users.map((u) => u.name) ?? [];
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    });

    test("should filter users by search term", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "searchable-match@example.com" });
      await serverClient.users.invite({ email: "unrelated@example.com" });

      const [error, result] = await serverClient.users.list({ search: "searchable" });

      expect(error).toBeNull();
      expect(result?.users).toHaveLength(1);
      expect(result?.users[0]).toMatchObject({ email: "searchable-match@example.com" });
      expect(result?.total).toBe(1);
    });

    test("should sort users by the given field and direction", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "aaa-sort@example.com" });
      await serverClient.users.invite({ email: "zzz-sort@example.com" });

      const [error, result] = await serverClient.users.list({
        sortBy: "email",
        sortDirection: "desc",
      });

      expect(error).toBeNull();

      const emails = result?.users.map((u) => u.email) ?? [];
      expect(emails.indexOf("zzz-sort@example.com")).toBeLessThan(
        emails.indexOf("aaa-sort@example.com"),
      );
    });

    test("should sort active users before invited users when sorting by status", async ({
      admin,
    }) => {
      await serverClient.users.invite({ email: "status-sort@example.com" });

      const [error, result] = await serverClient.users.list({
        sortBy: "status",
        sortDirection: "asc",
      });

      expect(error).toBeNull();

      const adminIndex = result?.users.findIndex((u) => u.id === admin.id) ?? -1;
      const invitedIndex =
        result?.users.findIndex((u) => u.email === "status-sort@example.com") ?? -1;
      expect(adminIndex).toBeLessThan(invitedIndex);
    });

    test("should sort users by createdAt without error", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "created-at-sort@example.com" });

      const [error, result] = await serverClient.users.list({
        sortBy: "createdAt",
        sortDirection: "desc",
      });

      expect(error).toBeNull();
      expect(result?.users[0]).toMatchObject({ email: "created-at-sort@example.com" });
    });

    test("should paginate with the limit and cursor params", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "page-a@example.com" });
      await serverClient.users.invite({ email: "page-b@example.com" });
      await serverClient.users.invite({ email: "page-c@example.com" });

      const [firstError, firstPage] = await serverClient.users.list({ limit: 3 });

      expect(firstError).toBeNull();
      expect(firstPage?.total).toBe(4);
      expect(firstPage?.users).toHaveLength(3);
      expect(firstPage?.nextCursor).not.toBeNull();

      const [secondError, secondPage] = await serverClient.users.list({
        limit: 3,
        cursor: firstPage!.nextCursor!,
      });

      expect(secondError).toBeNull();
      expect(secondPage?.users).toHaveLength(1);
      expect(secondPage?.nextCursor).toBeNull();

      const firstIds = firstPage?.users.map((u) => u.id) ?? [];
      const secondIds = secondPage?.users.map((u) => u.id) ?? [];
      expect(new Set([...firstIds, ...secondIds]).size).toBe(4);
    });

    test("should return every user once when paging through users with the same sort key", async ({
      admin,
    }) => {
      await serverClient.users.invite({ email: "tie-a@example.com" });
      await serverClient.users.invite({ email: "tie-b@example.com" });
      await serverClient.users.invite({ email: "tie-c@example.com" });

      const pages = [];
      let cursor: UsersCursor | undefined;

      do {
        const [error, page] = await serverClient.users.list({
          sortBy: "status",
          sortDirection: "asc",
          limit: 1,
          cursor,
        });

        expect(error).toBeNull();
        pages.push(page!);
        cursor = page?.nextCursor ?? undefined;
      } while (cursor);

      const users = pages.flatMap((page) => page.users);

      expect(pages).toHaveLength(4);
      expect(new Set(users.map((u) => u.id)).size).toBe(4);
      expect(users[0]).toMatchObject({ id: admin.id, status: "active" });
    });

    test("should keep the sort direction across pages", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "aaa-desc@example.com" });
      await serverClient.users.invite({ email: "zzz-desc@example.com" });

      const [, firstPage] = await serverClient.users.list({
        sortBy: "email",
        sortDirection: "desc",
        limit: 1,
      });
      const [, secondPage] = await serverClient.users.list({
        sortBy: "email",
        sortDirection: "desc",
        limit: 2,
        cursor: firstPage!.nextCursor!,
      });

      const emails = [...(firstPage?.users ?? []), ...(secondPage?.users ?? [])].map(
        (u) => u.email,
      );
      expect(emails[0]).toBe("zzz-desc@example.com");
      expect(emails).toEqual([...emails].sort((a, b) => b.localeCompare(a)));
      expect(secondPage?.nextCursor).toBeNull();
    });

    test("should only page through users matching the search term", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "match-1@example.com" });
      await serverClient.users.invite({ email: "match-2@example.com" });
      await serverClient.users.invite({ email: "other@example.com" });

      const [, firstPage] = await serverClient.users.list({ search: "match", limit: 1 });
      const [, secondPage] = await serverClient.users.list({
        search: "match",
        limit: 1,
        cursor: firstPage!.nextCursor!,
      });

      expect(firstPage?.total).toBe(2);
      expect(firstPage?.users[0]).toMatchObject({ email: "match-1@example.com" });
      expect(secondPage?.users[0]).toMatchObject({ email: "match-2@example.com" });
      expect(secondPage?.nextCursor).toBeNull();
    });
  });

  describe("invite", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.users.invite({ email: "new.user@example.com" });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.users.invite({ email: "new.user@example.com" });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return an invitation url when invited by an admin", async ({ admin: _ }) => {
      const [error, result] = await serverClient.users.invite({ email: "new.user@example.com" });

      expect(error).toBeNull();
      expect(result?.invitationUrl).toMatch(/^http:\/\/localhost:3000\/invitations\/.+/);
    });

    test("should return BAD_REQUEST when the user is already invited", async ({ admin: _ }) => {
      await serverClient.users.invite({ email: "duplicate@example.com" });

      const [error] = await serverClient.users.invite({ email: "duplicate@example.com" });
      expect(error?.code).toBe("BAD_REQUEST");
    });
  });

  describe("changeRole", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.users.changeRole({
        userId: "00000000-0000-0000-0000-000000000000",
        role: "admin",
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.users.changeRole({
        userId: "00000000-0000-0000-0000-000000000000",
        role: "admin",
      });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return FORBIDDEN when an admin targets their own role", async ({ admin }) => {
      const [error] = await serverClient.users.changeRole({ userId: admin.id, role: "viewer" });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should promote another user to admin", async ({ admin: _ }) => {
      const { name, email } = mocks.user.generateAuthUser();
      const { user: target } = await auth.api.createUser({
        body: { name, email, password: TEST_PASSWORD, role: "reviewer" },
      });

      const [error] = await serverClient.users.changeRole({ userId: target.id, role: "admin" });

      expect(error).toBeNull();
      const updated = await dbClient.users.findById(target.id);
      expect(updated?.role).toBe("admin");
    });

    test("should demote another user to a viewer", async ({ admin: _ }) => {
      const { name, email } = mocks.user.generateAuthUser();
      const { user: target } = await auth.api.createUser({
        body: { name, email, password: TEST_PASSWORD, role: "admin" },
      });

      const [error] = await serverClient.users.changeRole({ userId: target.id, role: "viewer" });

      expect(error).toBeNull();
      const updated = await dbClient.users.findById(target.id);
      expect(updated?.role).toBe("viewer");
    });
  });

  describe("remove", () => {
    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.users.remove({
        users: [{ status: "invited", invitationId: "00000000-0000-0000-0000-000000000000" }],
      });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should cancel an invitation for an SSO admin", async ({ admin, identityProvider }) => {
      const [, invitation] = await serverClient.users.invite({ email: "pending@example.com" });
      const invitationId = invitation!.invitationUrl.split("/").at(-1)!;
      await db.update(member).set({ role: "member" }).where(eq(member.userId, admin.id));
      await forwardAdminIdentity(admin.id, identityProvider);

      const [error] = await serverClient.users.remove({
        users: [{ status: "invited", invitationId }],
      });

      expect(error).toBeNull();
      const [, result] = await serverClient.users.list();
      expect(result?.users).toEqual([expect.objectContaining({ id: admin.id })]);
    });

    test("should not let an SSO admin remove an active user", async ({
      admin,
      identityProvider,
    }) => {
      await forwardAdminIdentity(admin.id, identityProvider);

      const [error] = await serverClient.users.remove({
        users: [{ status: "active", email: "jane@example.com" }],
      });

      expect(error).toMatchObject({
        code: "FORBIDDEN",
        message: "this is managed by your identity provider",
      });
    });

    test("should end the sessions of a removed member", async ({ admin, reviewer }) => {
      const reviewerHeaders = await headers();
      await signIn(admin.email);

      await serverClient.users.remove({ users: [{ status: "active", email: reviewer.email }] });

      vi.mocked(headers).mockResolvedValue(reviewerHeaders);
      const [error] = await serverClient.builds.list();
      expect(error?.code).toBe("UNAUTHORIZED");
      expect(await db.query.session.findFirst({ where: eq(session.userId, reviewer.id) })).toBe(
        undefined,
      );
    });

    test("should not let the open session of a removed member use the app", async ({
      reviewer,
    }) => {
      await db.delete(member).where(eq(member.userId, reviewer.id));

      const [error] = await serverClient.builds.list();

      expect(error?.code).toBe("UNAUTHORIZED");
    });
  });
});
