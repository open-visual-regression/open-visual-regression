import { convertSetCookieToCookie } from "better-auth/test";
import { headers } from "next/headers";
import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";

import { test, describe, expect, type IdentityProvider } from "@/lib/testing/fixtures";

import { authServerClient } from "..";
import { auth } from "../auth";
import { getCachedSession } from "../session";

vi.mock("next/headers");

const { logError } = vi.hoisted(() => ({ logError: vi.fn() }));

vi.mock("@ovr/logger", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ovr/logger")>();
  return {
    ...actual,
    createLogger: (name: string) =>
      name === "auth"
        ? Object.assign(actual.createLogger(name), { error: logError })
        : actual.createLogger(name),
  };
});

// auth.ts reads the auth mode when it's imported, so this has to be set before the imports run.
const { TOKEN_HEADER } = vi.hoisted(() => {
  const TOKEN_HEADER = "x-forwarded-id-token";

  process.env.OVR_AUTH_MODE = "trusted-proxy";
  process.env.OVR_AUTH_PROXY_TOKEN_HEADER = TOKEN_HEADER;
  process.env.OVR_AUTH_PROXY_ISSUER = "https://idp.example.com";
  process.env.OVR_AUTH_PROXY_JWKS_URL = "https://idp.example.com/keys";
  process.env.OVR_AUTH_ROLE_GROUPS = JSON.stringify({
    admin: ["ovr-admins"],
    reviewer: ["ovr-reviewers"],
  });

  return { TOKEN_HEADER };
});

const signIn = async (identityProvider: IdentityProvider, claims: Record<string, unknown> = {}) => {
  vi.stubEnv("OVR_AUTH_PROXY_ISSUER", identityProvider.issuer);
  vi.stubEnv("OVR_AUTH_PROXY_JWKS_URL", identityProvider.jwksUrl);

  return authServerClient.signInTrustedProxy({
    callbackURL: "/projects/1",
    headers: new Headers({ [TOKEN_HEADER]: await identityProvider.signToken(claims) }),
  });
};

describe("trustedProxy", () => {
  describe("trustedProxy sign-in", () => {
    test("should create a user for a new identity and sign them in", async ({
      identityProvider,
      organization,
    }) => {
      const response = await signIn(identityProvider, { groups: ["ovr-reviewers"] });

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("/projects/1");
      expect(response.headers.get("set-cookie")).toContain("better-auth.session_token=");

      const user = await dbClient.users.findByEmail("jane@example.com");
      expect(user).toMatchObject({ name: "Jane Doe", role: "reviewer" });
      expect(
        await dbClient.organizations.findMembership({
          userId: user!.id,
          organizationId: organization.id,
        }),
      ).toBeDefined();
    });

    test("should sign a returning identity in as the same user", async ({
      identityProvider,
      organization: _,
    }) => {
      await signIn(identityProvider, { groups: ["ovr-reviewers"] });
      const first = await dbClient.users.findByEmail("jane@example.com");

      const response = await signIn(identityProvider, { groups: ["ovr-reviewers"] });

      expect(response.status).toBe(302);
      expect(await dbClient.users.getUserCount()).toBe(2);
      expect((await dbClient.users.findByEmail("jane@example.com"))?.id).toBe(first?.id);
    });

    test("should update the role when the groups change", async ({
      identityProvider,
      organization: _,
    }) => {
      await signIn(identityProvider, { groups: ["ovr-reviewers"] });

      await signIn(identityProvider, { groups: ["ovr-admins"] });

      expect(await dbClient.users.findByEmail("jane@example.com")).toMatchObject({ role: "admin" });
    });

    test("should update the image when the picture changes", async ({
      identityProvider,
      organization: _,
    }) => {
      await signIn(identityProvider, {
        picture: "https://idp.example.com/old.png",
        groups: ["ovr-reviewers"],
      });

      await signIn(identityProvider, {
        picture: "https://idp.example.com/new.png",
        groups: ["ovr-reviewers"],
      });

      expect(await dbClient.users.findByEmail("jane@example.com")).toMatchObject({
        image: "https://idp.example.com/new.png",
      });
    });

    test("should sign an identity in as the existing user with the same email", async ({
      identityProvider,
      organization: _,
    }) => {
      const { user: existing } = await auth.api.createUser({
        body: { name: "Jane", email: "jane@example.com", password: "securepass123" },
      });

      const response = await signIn(identityProvider, { groups: ["ovr-admins"] });

      expect(response.status).toBe(302);
      expect(await dbClient.users.getUserCount()).toBe(2);
      expect(await dbClient.users.findById(existing.id)).toMatchObject({
        name: "Jane",
        role: "admin",
      });
    });

    test("should refuse an identity with no role without creating anything", async ({
      identityProvider,
      organization: _,
    }) => {
      const response = await signIn(identityProvider, { groups: ["marketing"] });

      expect(response.headers.get("location")).toBe("/forbidden");
      expect(await dbClient.users.findByEmail("jane@example.com")).toBeUndefined();
    });

    test("should refuse a token that fails verification", async ({
      identityProvider,
      organization: _,
    }) => {
      const response = await signIn(identityProvider, {
        iss: "https://attacker.example.com",
        groups: ["ovr-admins"],
      });

      expect(response.headers.get("location")).toBe("/forbidden");
      expect(await dbClient.users.findByEmail("jane@example.com")).toBeUndefined();
    });

    test("should set up the organization when the first admin signs in", async ({
      identityProvider,
    }) => {
      const response = await signIn(identityProvider, { groups: ["ovr-admins"] });

      expect(response.headers.get("location")).toBe("/projects/1");
      const organization = await dbClient.organizations.getOrganization();
      expect(organization).toMatchObject({ name: "OVR", slug: "ovr" });
      const user = await dbClient.users.findByEmail("jane@example.com");
      expect(
        await dbClient.organizations.findMembership({
          userId: user!.id,
          organizationId: organization!.id,
        }),
      ).toBeDefined();
    });

    test("should refuse anyone but an admin before the organization is set up", async ({
      identityProvider,
    }) => {
      const response = await signIn(identityProvider, { groups: ["ovr-reviewers"] });

      expect(response.headers.get("location")).toBe("/forbidden");
      expect(await dbClient.organizations.getOrganization()).toBeUndefined();
      expect(await dbClient.users.findByEmail("jane@example.com")).toBeUndefined();
    });

    test("should log who couldn't sign in and why when creating their account fails", async ({
      identityProvider,
      organization: _,
    }) => {
      const { internalAdapter } = await auth.$context;
      vi.spyOn(internalAdapter, "createAccount").mockRejectedValue(
        new Error("simulated db failure"),
      );

      const response = await signIn(identityProvider, { groups: ["ovr-reviewers"] });

      expect(response.status).toBe(500);
      expect(logError).toHaveBeenCalledWith(
        { err: expect.objectContaining({ message: "simulated db failure" }) },
        "Unable to create OAuth user",
      );
      expect(logError).toHaveBeenCalledWith(
        { email: "jane@example.com", reason: "unable to create user" },
        "sign-in failed",
      );
    });

    test("should not be served outside trusted-proxy mode", async () => {
      vi.stubEnv("OVR_AUTH_MODE", "local");

      const response = await authServerClient.signInTrustedProxy({ headers: new Headers() });

      expect(response.status).toBe(404);
    });
  });

  describe("getCachedSession with a trusted proxy", () => {
    const forward = async (
      identityProvider: IdentityProvider,
      cookie: Headers,
      claims: Record<string, unknown> = {},
    ) => {
      const requestHeaders = new Headers(cookie);
      requestHeaders.set(TOKEN_HEADER, await identityProvider.signToken(claims));
      vi.mocked(headers).mockResolvedValue(requestHeaders);
    };

    const signInAsJane = async (identityProvider: IdentityProvider) =>
      convertSetCookieToCookie(
        (await signIn(identityProvider, { groups: ["ovr-reviewers"] })).headers,
      );

    test("should return the session when the proxy identity matches", async ({
      identityProvider,
      organization: _,
    }) => {
      await forward(identityProvider, await signInAsJane(identityProvider), {
        groups: ["ovr-reviewers"],
      });

      expect((await getCachedSession())?.user).toMatchObject({
        email: "jane@example.com",
        role: "reviewer",
      });
    });

    test("should keep the session when the request carries no proxy identity", async ({
      identityProvider,
      organization: _,
    }) => {
      vi.mocked(headers).mockResolvedValue(await signInAsJane(identityProvider));

      expect((await getCachedSession())?.user.email).toBe("jane@example.com");
    });

    test("should drop the session when the proxy identity is someone else", async ({
      identityProvider,
      organization: _,
    }) => {
      await forward(identityProvider, await signInAsJane(identityProvider), {
        sub: "sam",
        email: "sam@example.com",
        groups: ["ovr-reviewers"],
      });

      expect(await getCachedSession()).toBeNull();
    });

    test("should apply a role change from the groups claim", async ({
      identityProvider,
      organization: _,
    }) => {
      await forward(identityProvider, await signInAsJane(identityProvider), {
        groups: ["ovr-admins"],
      });

      expect((await getCachedSession())?.user.role).toBe("admin");
      expect(await dbClient.users.findByEmail("jane@example.com")).toMatchObject({ role: "admin" });
    });

    test("should revoke every session when the identity loses access", async ({
      identityProvider,
      organization: _,
    }) => {
      const cookie = await signInAsJane(identityProvider);
      await forward(identityProvider, cookie, { groups: [] });

      expect(await getCachedSession()).toBeNull();

      vi.mocked(headers).mockResolvedValue(cookie);
      expect(await getCachedSession()).toBeNull();
    });
  });
});
