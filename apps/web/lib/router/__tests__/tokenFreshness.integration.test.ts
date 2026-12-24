import { headers } from "next/headers";
import { vi } from "vitest";

import { db, sql } from "@ovr/db/db";

import { auth } from "@/lib/auth/auth";
import { TRUSTED_PROXY_PROVIDER_ID } from "@/lib/auth/trustedProxy";
import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const stubTrustedProxyEnv = () => {
  vi.stubEnv("OVR_AUTH_MODE", "trusted-proxy");
  vi.stubEnv("OVR_AUTH_PROXY_TOKEN_HEADER", "x-forwarded-id-token");
  vi.stubEnv("OVR_AUTH_PROXY_ISSUER", "https://example.okta.com");
  vi.stubEnv("OVR_AUTH_PROXY_JWKS_URL", "https://example.okta.com/keys");
  vi.stubEnv("OVR_AUTH_ROLE_GROUPS", JSON.stringify({ reviewer: ["ovr-reviewers"] }));
};

const createToken = async () => {
  const [, created] = await serverClient.accessTokens.create({ name: "cursor" });
  vi.mocked(headers).mockResolvedValue(new Headers({ authorization: `Bearer ${created!.token}` }));
  stubTrustedProxyEnv();
};

const linkIdentity = async (userId: string) => {
  const { internalAdapter } = await auth.$context;
  await internalAdapter.linkAccount({
    providerId: TRUSTED_PROXY_PROVIDER_ID,
    accountId: "00u1",
    userId,
  });
};

describe("personal access tokens with a trusted proxy", () => {
  test("should accept a token whose owner has an SSO session", async ({ reviewer }) => {
    await linkIdentity(reviewer.id);
    await createToken();

    const [error] = await serverClient.builds.list();

    expect(error).toBeNull();
  });

  test("should reject a token whose owner never signed in through SSO", async ({ reviewer: _ }) => {
    await createToken();

    const [error] = await serverClient.builds.list();

    expect(error?.code).toBe("UNAUTHORIZED");
  });

  test("should reject a token whose owner's sessions have expired", async ({ reviewer }) => {
    await linkIdentity(reviewer.id);
    await createToken();
    await db.execute(sql`UPDATE session SET expires_at = now() - interval '1 day'`);

    const [error] = await serverClient.builds.list();

    expect(error?.code).toBe("UNAUTHORIZED");
  });

  test("should accept a token without an SSO identity in local mode", async ({ reviewer: _ }) => {
    await createToken();
    vi.stubEnv("OVR_AUTH_MODE", "local");

    const [error] = await serverClient.builds.list();

    expect(error).toBeNull();
  });
});
