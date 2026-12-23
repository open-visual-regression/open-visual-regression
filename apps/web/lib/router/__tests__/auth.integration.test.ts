import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { vi } from "vitest";

import { db } from "@ovr/db/db";
import { member, session } from "@ovr/db/schema";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const TEST_PASSWORD = "securepass123";

const visitFrom = (ip: string) =>
  vi.mocked(headers).mockResolvedValue(new Headers({ "x-forwarded-for": ip }));

describe("auth", () => {
  describe("signIn", () => {
    test("should start a session for a member", async ({ reviewer }) => {
      await db.delete(session);
      visitFrom("203.0.113.1");

      const [error] = await serverClient.auth.signIn({
        email: reviewer.email,
        password: TEST_PASSWORD,
      });

      expect(error).toBeNull();
      expect(await db.query.session.findFirst()).toMatchObject({
        userId: reviewer.id,
        ipAddress: "203.0.113.1",
      });
    });

    test("should return UNAUTHORIZED when the password is wrong", async ({ reviewer }) => {
      visitFrom("203.0.113.2");

      const [error] = await serverClient.auth.signIn({
        email: reviewer.email,
        password: "wrongpass123",
      });

      expect(error).toMatchObject({
        code: "UNAUTHORIZED",
        message: "Invalid email or password",
      });
    });

    test("should refuse someone who was removed", async ({ reviewer }) => {
      await db.delete(member).where(eq(member.userId, reviewer.id));
      visitFrom("203.0.113.3");

      const [error] = await serverClient.auth.signIn({
        email: reviewer.email,
        password: TEST_PASSWORD,
      });

      expect(error).toMatchObject({
        code: "UNAUTHORIZED",
        message: "this account no longer has access. ask an admin to invite you again",
      });
    });

    test("should return TOO_MANY_REQUESTS after three attempts", async ({ reviewer }) => {
      visitFrom("203.0.113.4");
      const attempt = () =>
        serverClient.auth.signIn({ email: reviewer.email, password: "wrongpass123" });
      await attempt();
      await attempt();
      await attempt();

      const [error] = await attempt();

      expect(error?.code).toBe("TOO_MANY_REQUESTS");
    });
  });

  describe("signOut", () => {
    test("should end the session and redirect to the sign-out page", async ({ reviewer }) => {
      vi.stubEnv("OVR_AUTH_MODE", "trusted-proxy");
      vi.stubEnv("OVR_AUTH_PROXY_TOKEN_HEADER", "x-forwarded-id-token");
      vi.stubEnv("OVR_AUTH_PROXY_ISSUER", "https://idp.example.com");
      vi.stubEnv("OVR_AUTH_PROXY_JWKS_URL", "https://idp.example.com/keys");
      vi.stubEnv("OVR_AUTH_PROXY_LOGOUT_URL", "https://sso.example.com/oauth2/sign_out");
      vi.stubEnv("OVR_AUTH_ROLE_GROUPS", JSON.stringify({ reviewer: ["ovr-reviewers"] }));

      const signOut = serverClient.auth.signOut();

      await expect(signOut).rejects.toMatchObject({
        digest: expect.stringContaining("https://sso.example.com/oauth2/sign_out"),
      });
      expect(
        await db.query.session.findFirst({ where: eq(session.userId, reviewer.id) }),
      ).toBeUndefined();
    });
  });
});
