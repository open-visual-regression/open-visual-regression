import { vi } from "vitest";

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

const ID = "00000000-0000-0000-0000-000000000000";

describe("localAuthMiddleware", () => {
  test.for([
    [
      "auth.signIn",
      () => serverClient.auth.signIn({ email: "admin@example.com", password: "securepass123" }),
    ],
    [
      "setup.exec",
      () =>
        serverClient.setup.exec({
          name: "Admin",
          email: "admin@example.com",
          password: "securepass123",
          organizationName: "Acme",
        }),
    ],
    [
      "invitations.getInvitation",
      () => serverClient.invitations.getInvitation({ invitationId: ID }),
    ],
    [
      "invitations.acceptInvitation",
      () =>
        serverClient.invitations.acceptInvitation({
          invitationId: ID,
          name: "Jane",
          password: "securepass123",
        }),
    ],
    ["users.invite", () => serverClient.users.invite({ email: "jane@example.com" })],
    [
      "users.remove",
      () => serverClient.users.remove({ users: [{ status: "active", email: "jane@example.com" }] }),
    ],
    ["users.changeRole", () => serverClient.users.changeRole({ userId: ID, role: "viewer" })],
    [
      "account.updateAccountInformation",
      () =>
        serverClient.account.updateAccountInformation({ name: "Jane", email: "jane@example.com" }),
    ],
    [
      "account.updatePassword",
      () =>
        serverClient.account.updatePassword({
          currentPassword: "securepass123",
          newPassword: "newsecurepass456",
        }),
    ],
  ] as const)(
    "should forbid %s when sign-in goes through a trusted proxy",
    async ([, call], { admin: _ }) => {
      stubTrustedProxyEnv();

      const [error] = await call();

      expect(error).toMatchObject({
        code: "FORBIDDEN",
        message: "this is managed by your identity provider",
      });
    },
  );

  test("should allow local auth procedures in local mode", async ({ admin: _ }) => {
    const [error] = await serverClient.users.invite({ email: "jane@example.com" });

    expect(error).toBeNull();
  });
});
