import { vi } from "vitest";

import { serverClient } from "@/lib/router";
import { describe, expect, test } from "@/lib/testing/fixtures";

import { register } from "../../instrumentation";

vi.mock("next/headers");

describe("register", () => {
  test("should cancel pending invitations when sign-in goes through a trusted proxy", async ({
    admin,
  }) => {
    await serverClient.users.invite({ email: "pending@example.com" });
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("OVR_AUTH_MODE", "trusted-proxy");
    vi.stubEnv("OVR_AUTH_PROXY_TOKEN_HEADER", "authorization");
    vi.stubEnv("OVR_AUTH_PROXY_ISSUER", "https://idp.example.com");
    vi.stubEnv("OVR_AUTH_PROXY_JWKS_URL", "https://idp.example.com/keys");
    vi.stubEnv("OVR_AUTH_ROLE_GROUPS", '{"admin":["ovr-admins"]}');

    await register();

    vi.stubEnv("OVR_AUTH_MODE", "local");
    const [, result] = await serverClient.users.list();
    expect(result?.users).toEqual([expect.objectContaining({ id: admin.id })]);
  });

  test("should keep pending invitations in local mode", async ({ admin: _ }) => {
    await serverClient.users.invite({ email: "pending@example.com" });
    vi.stubEnv("NEXT_RUNTIME", "nodejs");

    await register();

    const [, result] = await serverClient.users.list();
    expect(result?.users).toContainEqual(
      expect.objectContaining({ email: "pending@example.com", status: "invited" }),
    );
  });
});
