import { headers } from "next/headers";
import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";

import { serverClient } from "@/lib/router";
import { describe, expect, test, type IdentityProvider } from "@/lib/testing/fixtures";

import { GET } from "../route";

vi.mock("next/headers");

const TOKEN_HEADER = "x-forwarded-id-token";

const buildRequest = async (callbackURL: string) =>
  GET(
    new Request(`http://localhost/api/auth/sign-in/trusted-proxy?callbackURL=${callbackURL}`, {
      headers: await headers(),
    }),
  );

const forwardIdentity = async (identityProvider: IdentityProvider, groups: string[]) => {
  vi.stubEnv("OVR_AUTH_MODE", "trusted-proxy");
  vi.stubEnv("OVR_AUTH_PROXY_TOKEN_HEADER", TOKEN_HEADER);
  vi.stubEnv("OVR_AUTH_PROXY_ISSUER", identityProvider.issuer);
  vi.stubEnv("OVR_AUTH_PROXY_JWKS_URL", identityProvider.jwksUrl);
  vi.stubEnv("OVR_AUTH_ROLE_GROUPS", JSON.stringify({ reviewer: ["ovr-reviewers"] }));
  const token = await identityProvider.signToken({ groups });
  vi.mocked(headers).mockResolvedValue(new Headers({ [TOKEN_HEADER]: token }));
};

const inviteUser = async () => {
  const [, result] = await serverClient.users.invite({ email: "pending@example.com" });

  return result!.invitationUrl.split("/").at(-1)!;
};

describe("GET /api/auth/sign-in/trusted-proxy", () => {
  test("should redirect to the requested page after signing in", async ({
    identityProvider,
    organization: _,
  }) => {
    await forwardIdentity(identityProvider, ["ovr-reviewers"]);

    const response = await buildRequest("/projects/1");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/projects/1");
  });

  test("should cancel pending invitations after signing in", async ({
    admin: _,
    identityProvider,
  }) => {
    const invitationId = await inviteUser();
    await forwardIdentity(identityProvider, ["ovr-reviewers"]);

    await buildRequest("/projects/1");

    expect(await dbClient.users.findInvitationById(invitationId)).toMatchObject({
      status: "canceled",
    });
  });

  test("should keep pending invitations when sign-in is refused", async ({
    admin: _,
    identityProvider,
  }) => {
    const invitationId = await inviteUser();
    await forwardIdentity(identityProvider, ["marketing"]);

    await buildRequest("/projects/1");

    expect(await dbClient.users.findInvitationById(invitationId)).toMatchObject({
      status: "pending",
    });
  });

  test("should return 404 when sign-in doesn't go through a trusted proxy", async () => {
    const response = await buildRequest("/projects/1");

    expect(response.status).toBe(404);
  });
});
