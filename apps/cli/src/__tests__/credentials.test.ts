import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import { StandardRPCJsonSerializer, StandardRPCSerializer } from "@orpc/client/standard";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CredentialError, resolveUploadCredential } from "../credentials";

const serializer = new StandardRPCSerializer(new StandardRPCJsonSerializer());

type Exchange = (oidcToken: string) => { status: number; body: unknown };

// Plays both GitHub's OIDC token endpoint and the OVR server's exchange procedure.
const startServer = async (exchange: Exchange) => {
  const oidcRequests: { audience: string | null; authorization?: string }[] = [];
  const exchanged: string[] = [];

  const server = createServer(async (request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? "", "http://localhost");

    if (url.pathname === "/oidc") {
      oidcRequests.push({
        audience: url.searchParams.get("audience"),
        authorization: request.headers.authorization,
      });
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ value: `oidc-${oidcRequests.length}` }));
      return;
    }

    let raw = "";
    for await (const chunk of request) {
      raw += chunk;
    }
    const { json } = JSON.parse(raw) as { json: { token: string } };
    exchanged.push(json.token);
    const { status, body } = exchange(json.token);
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(serializer.serialize(body)));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    url,
    oidcRequests,
    exchanged,
    githubEnv: {
      GITHUB_ACTIONS: "true",
      ACTIONS_ID_TOKEN_REQUEST_URL: `${url}/oidc?api-version=2.0`,
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: "request-token",
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};

const uploadToken = (oidcToken: string, expiresInMs = 15 * 60_000) => ({
  status: 200,
  body: { token: `ovr_upload_for_${oidcToken}`, expiresAt: new Date(Date.now() + expiresInMs) },
});

let server: Awaited<ReturnType<typeof startServer>> | undefined;

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("resolveUploadCredential", () => {
  test("uses OVR_API_KEY when it's set, even in GitHub Actions", async () => {
    const credential = resolveUploadCredential("https://ovr.example.com", {
      OVR_API_KEY: "ovr_api_key_abc",
      GITHUB_ACTIONS: "true",
    });

    expect(credential.kind).toBe("apiKey");
    expect(await credential.getToken()).toBe("ovr_api_key_abc");
  });

  test("asks for OVR_API_KEY outside a CI job it knows", () => {
    expect(() => resolveUploadCredential("https://ovr.example.com", {})).toThrow(
      "Set the OVR_API_KEY environment variable, or run in a CI job OVR trusts: GitHub Actions, or a job that puts its OIDC token in OVR_ID_TOKEN.",
    );
  });

  test("says what to add when a GitHub Actions job can't request an OIDC token", () => {
    expect(() =>
      resolveUploadCredential("https://ovr.example.com", { GITHUB_ACTIONS: "true" }),
    ).toThrow("permissions: id-token: write");
  });

  test("exchanges a GitHub Actions OIDC token issued for the server", async () => {
    server = await startServer((oidcToken) => uploadToken(oidcToken));
    const credential = resolveUploadCredential(`${server.url}/`, server.githubEnv);

    expect(credential.kind).toBe("ciToken");
    expect(await credential.getToken()).toBe("ovr_upload_for_oidc-1");
    expect(server.oidcRequests).toEqual([
      { audience: server.url, authorization: "Bearer request-token" },
    ]);
  });

  test("reuses the upload token until it's about to expire", async () => {
    server = await startServer((oidcToken) =>
      uploadToken(oidcToken, oidcToken === "oidc-1" ? 3 * 60_000 : 15 * 60_000),
    );
    const credential = resolveUploadCredential(server.url, server.githubEnv);

    expect(await credential.getToken()).toBe("ovr_upload_for_oidc-1");
    expect(await credential.getToken()).toBe("ovr_upload_for_oidc-1");

    vi.useFakeTimers({ now: Date.now() + 90_000, toFake: ["Date"] });

    expect(await credential.getToken()).toBe("ovr_upload_for_oidc-2");
    expect(server.exchanged).toEqual(["oidc-1", "oidc-2"]);
  });

  test("exchanges the token a GitLab CI job put in OVR_ID_TOKEN", async () => {
    server = await startServer((oidcToken) => uploadToken(oidcToken));
    const credential = resolveUploadCredential(server.url, {
      GITLAB_CI: "true",
      OVR_ID_TOKEN: "gitlab-id-token",
    });

    expect(credential.source).toBe("this GitLab CI job's OIDC token");
    expect(await credential.getToken()).toBe("ovr_upload_for_gitlab-id-token");
    expect(server.exchanged).toEqual(["gitlab-id-token"]);
  });

  test("prefers OVR_ID_TOKEN to GitHub Actions' token endpoint", async () => {
    server = await startServer((oidcToken) => uploadToken(oidcToken));
    const credential = resolveUploadCredential(server.url, {
      ...server.githubEnv,
      OVR_ID_TOKEN: "own-token",
    });

    expect(await credential.getToken()).toBe("ovr_upload_for_own-token");
    expect(server.oidcRequests).toEqual([]);
  });

  test("says how to add an OIDC token to a GitLab CI job", () => {
    expect(() => resolveUploadCredential("https://ovr.example.com", { GITLAB_CI: "true" })).toThrow(
      "id_tokens: { OVR_ID_TOKEN: { aud: <your OVR URL> } }",
    );
  });

  test("explains when OVR doesn't trust the job", async () => {
    server = await startServer(() => ({
      status: 403,
      body: {
        defined: false,
        code: "FORBIDDEN",
        status: 403,
        message: "this token's repository_owner (someone-else) isn't one OVR trusts",
      },
    }));
    const credential = resolveUploadCredential(server.url, server.githubEnv);

    const error = await credential.getToken().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(CredentialError);
    expect((error as Error).message).toBe(
      "OVR didn't accept this GitHub Actions job's OIDC token: this token's repository_owner (someone-else) isn't one OVR trusts. Ask your OVR admin to trust it in OVR_TRUSTED_ISSUERS, or set OVR_API_KEY.",
    );
  });
});
