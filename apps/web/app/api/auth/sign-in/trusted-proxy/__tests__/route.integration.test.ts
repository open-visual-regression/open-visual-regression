import { headers } from "next/headers";
import { vi } from "vitest";

import { getAuthConfig } from "@/lib/auth/config";
import { describe, expect, test } from "@/lib/testing/fixtures";

import { GET } from "../route";

vi.mock("next/headers");
vi.mock("@/lib/auth/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/config")>()),
  getAuthConfig: vi.fn(),
}));

const TOKEN_HEADER = "x-forwarded-id-token";

const signIn = () =>
  GET(new Request("http://localhost/api/auth/sign-in/trusted-proxy?callbackURL=/projects/1"));

describe("GET /api/auth/sign-in/trusted-proxy", () => {
  test("should redirect to the requested page after signing in", async ({
    identityProvider,
    organization: _,
  }) => {
    vi.mocked(getAuthConfig).mockReturnValue({
      mode: "trusted-proxy",
      tokenHeader: TOKEN_HEADER,
      issuer: identityProvider.issuer,
      jwksUrl: identityProvider.jwksUrl,
      algorithms: ["ES256"],
      emailClaim: "email",
      nameClaim: "name",
      pictureClaim: "picture",
      groupsClaim: "groups",
      roleGroups: { reviewer: ["ovr-reviewers"] },
      organizationName: "OVR",
    });
    vi.mocked(headers).mockResolvedValue(
      new Headers({
        [TOKEN_HEADER]: await identityProvider.signToken({ groups: ["ovr-reviewers"] }),
      }),
    );

    const response = await signIn();

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/projects/1");
  });

  test("should return 404 outside trusted-proxy mode", async () => {
    vi.mocked(getAuthConfig).mockReturnValue({ mode: "local" });
    vi.mocked(headers).mockResolvedValue(new Headers());

    const response = await signIn();

    expect(response.status).toBe(404);
  });
});
