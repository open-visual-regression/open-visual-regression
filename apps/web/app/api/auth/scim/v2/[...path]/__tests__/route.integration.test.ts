import { convertSetCookieToCookie } from "better-auth/test";
import { headers } from "next/headers";
import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";

import { authServerClient } from "@/lib/auth";
import { serverClient } from "@/lib/router";
import { describe, expect, test, type IdentityProvider } from "@/lib/testing/fixtures";

import { DELETE, GET, PATCH, POST, PUT } from "../route";

vi.mock("next/headers");

const { SCIM_TOKEN, TOKEN_HEADER } = vi.hoisted(() => {
  const SCIM_TOKEN = "scim-token-with-at-least-32-characters";
  const TOKEN_HEADER = "x-forwarded-id-token";

  process.env.OVR_AUTH_MODE = "trusted-proxy";
  process.env.OVR_AUTH_PROXY_TOKEN_HEADER = TOKEN_HEADER;
  process.env.OVR_AUTH_PROXY_ISSUER = "https://idp.example.com";
  process.env.OVR_AUTH_PROXY_JWKS_URL = "https://idp.example.com/keys";
  process.env.OVR_AUTH_ROLE_GROUPS = JSON.stringify({ reviewer: ["ovr-reviewers"] });
  process.env.OVR_SCIM_TOKEN = SCIM_TOKEN;

  return { SCIM_TOKEN, TOKEN_HEADER };
});

type ScimUser = {
  schemas: string[];
  userName: string;
  externalId: string;
  name: { givenName: string; familyName: string };
  emails: { primary: boolean; value: string; type: string }[];
  displayName: string;
  active: boolean;
};

const JANE: ScimUser = {
  schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
  userName: "jane@example.com",
  externalId: "jane-external-id",
  name: { givenName: "Jane", familyName: "Doe" },
  emails: [{ primary: true, value: "jane@example.com", type: "work" }],
  displayName: "Jane Doe",
  active: true,
};

const buildRequest = (method: string, path: string, body?: unknown, token = SCIM_TOKEN) =>
  new Request(`http://localhost:3000/api/auth/scim/v2${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/scim+json" },
    body: body ? JSON.stringify(body) : undefined,
  });

const provision = async (user: ScimUser) => {
  const response = await POST(buildRequest("POST", "/Users", user));
  const { id } = (await response.json()) as { id: string };

  return { status: response.status, id };
};

const signIn = async (identityProvider: IdentityProvider, claims: Record<string, unknown> = {}) => {
  vi.stubEnv("OVR_AUTH_PROXY_ISSUER", identityProvider.issuer);
  vi.stubEnv("OVR_AUTH_PROXY_JWKS_URL", identityProvider.jwksUrl);
  const token = await identityProvider.signToken({ groups: ["ovr-reviewers"], ...claims });
  const response = await authServerClient.signInTrustedProxy({
    callbackURL: "/projects",
    headers: new Headers({ [TOKEN_HEADER]: token }),
  });
  const sessionHeaders = convertSetCookieToCookie(response.headers);
  sessionHeaders.set(TOKEN_HEADER, token);

  return { location: response.headers.get("location"), sessionHeaders };
};

const createToken = async (sessionHeaders: Headers) => {
  vi.mocked(headers).mockResolvedValue(sessionHeaders);
  const [, created] = await serverClient.accessTokens.create({ name: "laptop" });

  return new Headers({ authorization: `Bearer ${created!.token}` });
};

const listBuilds = async (requestHeaders: Headers) => {
  vi.mocked(headers).mockResolvedValue(requestHeaders);

  return serverClient.builds.list();
};

describe("/api/auth/scim/v2", () => {
  test("should reject a wrong token", async ({ organization: _ }) => {
    const response = await GET(buildRequest("GET", "/Users", undefined, "wrong-token"));

    expect(response.status).toBe(401);
  });

  test("should link a provisioned person to the user with the same email", async ({
    identityProvider,
    organization: _,
  }) => {
    await signIn(identityProvider);
    const userCount = await dbClient.users.getUserCount();

    const { status } = await provision(JANE);

    expect(status).toBe(201);
    expect(await dbClient.users.getUserCount()).toBe(userCount);
  });

  test("should link a provisioned person to the user with the same identity provider ID", async ({
    identityProvider,
    organization: _,
  }) => {
    await signIn(identityProvider, { sub: JANE.externalId, email: "jane.smith@example.com" });
    const userCount = await dbClient.users.getUserCount();

    await provision(JANE);

    expect(await dbClient.users.getUserCount()).toBe(userCount);
  });

  test("should sign a person in as the user created for them when their emails differ", async ({
    identityProvider,
    organization: _,
  }) => {
    await provision(JANE);
    const userCount = await dbClient.users.getUserCount();

    await signIn(identityProvider, { sub: JANE.externalId, email: "jane.smith@example.com" });

    expect(await dbClient.users.getUserCount()).toBe(userCount);
    expect(await dbClient.users.findByEmail(JANE.userName)).toMatchObject({ role: "reviewer" });
  });

  test("should deactivate a person whose email belongs to another user", async ({
    identityProvider,
    organization: _,
  }) => {
    const claims = { sub: JANE.externalId, email: "jane.smith@example.com" };
    await signIn(identityProvider, claims);
    await signIn(identityProvider, { sub: "another-jane", email: JANE.userName });

    await provision({ ...JANE, active: false });

    const { location } = await signIn(identityProvider, claims);
    expect(location).toBe("/forbidden");
  });

  test("should end a deactivated person's sessions and access tokens", async ({
    identityProvider,
    organization: _,
  }) => {
    const { sessionHeaders } = await signIn(identityProvider);
    const tokenHeaders = await createToken(sessionHeaders);
    const { id } = await provision(JANE);

    await PUT(buildRequest("PUT", `/Users/${id}`, { ...JANE, active: false }));

    const [sessionError] = await listBuilds(sessionHeaders);
    const [tokenError] = await listBuilds(tokenHeaders);
    expect(sessionError).toMatchObject({ code: "UNAUTHORIZED" });
    expect(tokenError).toMatchObject({ code: "UNAUTHORIZED" });
  });

  test("should send a deactivated person to the forbidden page when they sign in", async ({
    identityProvider,
    organization: _,
  }) => {
    await signIn(identityProvider);
    await provision({ ...JANE, active: false });

    const { location } = await signIn(identityProvider);

    expect(location).toBe("/forbidden");
  });

  test("should deactivate a person with a PATCH request", async ({
    identityProvider,
    organization: _,
  }) => {
    const { id } = await provision(JANE);

    await PATCH(
      buildRequest("PATCH", `/Users/${id}`, {
        schemas: ["urn:ietf:params:scim:api:messages:2.0:PatchOp"],
        Operations: [{ op: "Replace", path: "active", value: "False" }],
      }),
    );

    const { location } = await signIn(identityProvider);
    expect(location).toBe("/forbidden");
  });

  test("should deactivate a person with a DELETE request", async ({
    identityProvider,
    organization: _,
  }) => {
    const { id } = await provision(JANE);

    await DELETE(buildRequest("DELETE", `/Users/${id}`));

    const { location } = await signIn(identityProvider);
    expect(location).toBe("/forbidden");
  });

  test("should let a reactivated person sign in", async ({ identityProvider, organization: _ }) => {
    const { id } = await provision({ ...JANE, active: false });

    await PUT(buildRequest("PUT", `/Users/${id}`, JANE));

    const { location } = await signIn(identityProvider);
    expect(location).toBe("/projects");
  });
});
