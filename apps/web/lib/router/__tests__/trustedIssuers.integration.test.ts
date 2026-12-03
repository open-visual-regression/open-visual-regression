import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { exportJWK, generateKeyPair, type JWTPayload, SignJWT } from "jose";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import { dbClient } from "@ovr/db/client";

import { serverClient } from "@/lib/router";
import { describe, expect, test } from "@/lib/testing/fixtures";
import { asBearer } from "@/lib/testing/headers";

vi.mock("next/headers");

const AUDIENCE = "http://localhost:3000";

type FakeIssuer = {
  url: string;
  requests: string[];
  sign: (
    claims: JWTPayload,
    options?: { audience?: string; expiresIn?: string },
  ) => Promise<string>;
  close: () => Promise<void>;
};

// An OIDC issuer like GitHub's, serving a discovery document and its signing keys.
const startFakeIssuer = async (): Promise<FakeIssuer> => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "test-key", alg: "RS256", use: "sig" };
  const requests: string[] = [];
  let url = "";

  const server: Server = createServer((request, response) => {
    requests.push(request.url ?? "");
    response.setHeader("content-type", "application/json");

    if (request.url === "/.well-known/openid-configuration") {
      response.end(JSON.stringify({ issuer: url, jwks_uri: `${url}/keys` }));
    } else if (request.url === "/keys") {
      response.end(JSON.stringify({ keys: [jwk] }));
    } else {
      response.statusCode = 404;
      response.end("{}");
    }
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    url,
    requests,
    sign: (claims, { audience = AUDIENCE, expiresIn = "5m" } = {}) =>
      new SignJWT(claims)
        .setProtectedHeader({ alg: "RS256", kid: "test-key" })
        .setIssuer(url)
        .setAudience(audience)
        .setIssuedAt()
        .setExpirationTime(expiresIn)
        .sign(privateKey),
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
};

const githubClaims = (overrides: JWTPayload = {}): JWTPayload => ({
  sub: "repo:acme/web:ref:refs/heads/main",
  repository: "acme/web",
  repository_owner: "acme",
  ref: "refs/heads/main",
  event_name: "push",
  run_id: "1001",
  run_attempt: "1",
  ...overrides,
});

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "",
  gitMainBranch: "main",
};

let github: FakeIssuer;
let generic: FakeIssuer;
let untrusted: FakeIssuer;

beforeAll(async () => {
  [github, generic, untrusted] = await Promise.all([
    startFakeIssuer(),
    startFakeIssuer(),
    startFakeIssuer(),
  ]);
});

afterAll(async () => {
  await Promise.all([github.close(), generic.close(), untrusted.close()]);
  delete process.env.OVR_TRUSTED_ISSUERS;
});

beforeEach(() => {
  process.env.OVR_TRUSTED_ISSUERS = JSON.stringify([
    { issuer: github.url, provider: "github", claims: { repository_owner: "acme" } },
    {
      issuer: generic.url,
      provider: "generic",
      claims: { team: ["web", "design"] },
      refClaim: "branch_ref",
    },
  ]);
});

const exchange = async (token: string) => serverClient.uploadTokens.exchange({ token });

// Uploads as a CI job would: exchange its token, then create a build with the upload token.
const uploadWith = async (ciToken: string, branch: string, projectId: string) => {
  const [exchangeError, exchanged] = await exchange(ciToken);
  expect(exchangeError).toBeNull();
  asBearer(exchanged!.token);

  return serverClient.builds.createBuild({ projectId, branch, commitSha: "a".repeat(40) });
};

// Add projects before uploading, while the request still carries the admin's session.
const addProject = async () => {
  const [, added] = await serverClient.projects.add(TEST_PROJECT);
  return added!.projectId;
};

describe("uploadTokens.exchange", () => {
  test("exchanges a trusted token for an upload token", async ({ admin: _ }) => {
    const [error, result] = await exchange(await github.sign(githubClaims()));

    expect(error).toBeNull();
    expect(result?.token).toMatch(/^ovr_upload_/);
    expect(result!.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  test("rejects a token whose claims don't match", async ({ admin: _ }) => {
    const [error] = await exchange(
      await github.sign(githubClaims({ repository_owner: "someone-else" })),
    );

    expect(error?.code).toBe("FORBIDDEN");
    expect(error?.message).toContain("repository_owner (someone-else)");
  });

  test("accepts any of a claim's allowed values", async ({ admin: _ }) => {
    const [error] = await exchange(
      await generic.sign({ sub: "job:design-system:17", team: "design" }),
    );

    expect(error).toBeNull();
  });

  test("rejects a token for another audience", async ({ admin: _ }) => {
    const [error] = await exchange(
      await github.sign(githubClaims(), { audience: "https://somewhere-else.example.com" }),
    );

    expect(error?.code).toBe("UNAUTHORIZED");
  });

  test("rejects an expired token", async ({ admin: _ }) => {
    const [error] = await exchange(await github.sign(githubClaims(), { expiresIn: "-1m" }));

    expect(error?.code).toBe("UNAUTHORIZED");
  });

  test("rejects an issuer that isn't configured, without contacting it", async ({ admin: _ }) => {
    const [error] = await exchange(await untrusted.sign(githubClaims()));

    expect(error?.code).toBe("FORBIDDEN");
    expect(untrusted.requests).toEqual([]);
  });

  test("rejects a token signed with another key, claiming a trusted issuer", async ({
    admin: _,
  }) => {
    const forged = await untrusted.sign(githubClaims());
    // Re-sign the untrusted issuer's token so it claims the trusted issuer.
    const [, payload] = forged.split(".");
    const claims = JSON.parse(Buffer.from(payload!, "base64url").toString()) as JWTPayload;
    const { privateKey } = await generateKeyPair("RS256");
    const token = await new SignJWT({ ...claims, iss: github.url })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .sign(privateKey);

    const [error] = await exchange(token);

    expect(error?.code).toBe("UNAUTHORIZED");
  });

  test("rejects anything that isn't a JWT", async ({ admin: _ }) => {
    const [error] = await exchange("not-a-jwt");

    expect(error?.code).toBe("UNAUTHORIZED");
  });

  test("rejects everything when no issuers are configured", async ({ admin: _ }) => {
    delete process.env.OVR_TRUSTED_ISSUERS;

    const [error] = await exchange(await github.sign(githubClaims()));

    expect(error?.code).toBe("FORBIDDEN");
  });
});

describe("main-branch builds from an exchanged token", () => {
  test("a push to main can upload a main build", async ({ admin: _ }) => {
    const projectId = await addProject();
    const [error] = await uploadWith(await github.sign(githubClaims()), "main", projectId);

    expect(error).toBeNull();
  });

  test("a pull request job can upload its branch, but not main", async ({ admin: _ }) => {
    const projectId = await addProject();
    const ciToken = await github.sign(
      githubClaims({ ref: "refs/pull/7/merge", event_name: "pull_request" }),
    );

    const [branchError] = await uploadWith(ciToken, "feature/cards", projectId);
    const [mainError] = await uploadWith(ciToken, "main", projectId);

    expect(branchError).toBeNull();
    expect(mainError?.code).toBe("FORBIDDEN");
  });

  test("a pull_request_target job can't upload main, though its ref is main", async ({
    admin: _,
  }) => {
    const projectId = await addProject();
    const ciToken = await github.sign(githubClaims({ event_name: "pull_request_target" }));

    const [error] = await uploadWith(ciToken, "main", projectId);

    expect(error?.code).toBe("FORBIDDEN");
  });

  test("a push to another branch can't upload main", async ({ admin: _ }) => {
    const projectId = await addProject();
    const ciToken = await github.sign(githubClaims({ ref: "refs/heads/feature/cards" }));

    const [error] = await uploadWith(ciToken, "main", projectId);

    expect(error?.code).toBe("FORBIDDEN");
  });

  test("a generic issuer's job on main can upload a main build", async ({ admin: _ }) => {
    const projectId = await addProject();
    const ciToken = await generic.sign({
      sub: "job:web:42",
      team: "web",
      branch_ref: "refs/heads/main",
    });

    const [error] = await uploadWith(ciToken, "main", projectId);

    expect(error).toBeNull();
  });

  test("a generic issuer's job can't upload main without refClaim naming main", async ({
    admin: _,
  }) => {
    const projectId = await addProject();
    const otherBranch = await generic.sign({
      sub: "job:web:43",
      team: "web",
      branch_ref: "refs/heads/feature/cards",
    });
    const noRef = await generic.sign({ sub: "job:web:44", team: "web" });

    const [otherBranchError] = await uploadWith(otherBranch, "main", projectId);
    const [noRefError] = await uploadWith(noRef, "main", projectId);

    expect(otherBranchError?.code).toBe("FORBIDDEN");
    expect(noRefError?.code).toBe("FORBIDDEN");
  });
});

describe("retries across re-exchanged tokens", () => {
  test("the same job can retry, another run of the same workflow can't", async ({ admin: _ }) => {
    const [, added] = await serverClient.projects.add(TEST_PROJECT);
    const input = {
      projectId: added!.projectId,
      buildId: "01a23300-0000-7000-8000-000000000001",
      branch: "feature/cards",
      commitSha: "a".repeat(40),
    };
    const claims = githubClaims({ ref: "refs/heads/feature/cards" });

    const [, first] = await exchange(await github.sign(claims));
    asBearer(first!.token);
    await serverClient.builds.createBuild(input);

    const [, again] = await exchange(await github.sign(claims));
    asBearer(again!.token);
    const [retryError] = await serverClient.builds.createBuild(input);

    const [, otherRun] = await exchange(await github.sign({ ...claims, run_id: "1002" }));
    asBearer(otherRun!.token);
    const [otherError] = await serverClient.builds.createBuild(input);

    expect(retryError).toBeNull();
    expect(otherError?.code).toBe("CONFLICT");
    expect(await dbClient.builds.findById(input.buildId)).toMatchObject({ createdBy: null });
  });
});
