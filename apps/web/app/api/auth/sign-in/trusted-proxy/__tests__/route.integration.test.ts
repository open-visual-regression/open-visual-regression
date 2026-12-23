import { headers } from "next/headers";
import { vi } from "vitest";

import { describe, expect, test } from "@/lib/testing/fixtures";

import { GET } from "../route";

vi.mock("next/headers");

const TOKEN_HEADER = "x-forwarded-id-token";

const buildRequest = async (callbackURL: string) =>
  GET(
    new Request(`http://localhost/api/auth/sign-in/trusted-proxy?callbackURL=${callbackURL}`, {
      headers: await headers(),
    }),
  );

describe("GET /api/auth/sign-in/trusted-proxy", () => {
  test("should redirect to the requested page after signing in", async ({
    identityProvider,
    organization: _,
  }) => {
    vi.stubEnv("OVR_AUTH_MODE", "trusted-proxy");
    vi.stubEnv("OVR_AUTH_PROXY_TOKEN_HEADER", TOKEN_HEADER);
    vi.stubEnv("OVR_AUTH_PROXY_ISSUER", identityProvider.issuer);
    vi.stubEnv("OVR_AUTH_PROXY_JWKS_URL", identityProvider.jwksUrl);
    vi.stubEnv("OVR_AUTH_ROLE_GROUPS", JSON.stringify({ reviewer: ["ovr-reviewers"] }));
    const token = await identityProvider.signToken({ groups: ["ovr-reviewers"] });
    vi.mocked(headers).mockResolvedValue(new Headers({ [TOKEN_HEADER]: token }));

    const response = await buildRequest("/projects/1");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/projects/1");
  });

  test("should return 404 when sign-in doesn't go through a trusted proxy", async () => {
    const response = await buildRequest("/projects/1");

    expect(response.status).toBe(404);
  });
});
