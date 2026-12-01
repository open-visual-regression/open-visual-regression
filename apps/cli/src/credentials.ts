import { ORPCError } from "@orpc/client";

import { createClient } from "./client";
import { UnsupportedByServerError } from "./errors";

// How a command authenticates: a fixed key, or an upload token it exchanged for the CI job's
// OIDC token and exchanges again before it expires.
export type Credential = {
  kind: "apiKey" | "ciToken";
  // What the CLI says when it starts, e.g. "the OVR_API_KEY environment variable".
  source: string;
  getToken: () => Promise<string>;
};

export class CredentialError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CredentialError";
  }
}

export const apiKeyCredential = (apiKey: string): Credential => ({
  kind: "apiKey",
  source: "the OVR_API_KEY environment variable",
  getToken: async () => apiKey,
});

// Requests an OIDC token from the CI provider, with the OVR server as its audience.
type OidcTokenProvider = {
  name: string;
  getToken: (audience: string) => Promise<string>;
};

const githubActions = (env: NodeJS.ProcessEnv): OidcTokenProvider | undefined => {
  const requestUrl = env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const requestToken = env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;

  if (env.GITHUB_ACTIONS !== "true") {
    return undefined;
  }

  if (!requestUrl || !requestToken) {
    throw new CredentialError(
      "OVR_API_KEY isn't set, and this GitHub Actions job can't request an OIDC token. Give the job `permissions: id-token: write`, or set OVR_API_KEY.",
    );
  }

  return {
    name: "GitHub Actions",
    getToken: async (audience) => {
      const url = new URL(requestUrl);
      url.searchParams.set("audience", audience);
      const response = await fetch(url, { headers: { authorization: `Bearer ${requestToken}` } });

      if (!response.ok) {
        throw new CredentialError(
          `GitHub Actions wouldn't issue an OIDC token (HTTP ${response.status})`,
        );
      }

      const { value } = (await response.json()) as { value?: unknown };

      if (typeof value !== "string") {
        throw new CredentialError("GitHub Actions returned an OIDC token response with no token");
      }

      return value;
    },
  };
};

// A token the job put in OVR_ID_TOKEN, as GitLab CI does with `id_tokens:`. It's issued before
// the CLI runs, so its audience is whatever the job asked for.
const idTokenVariable = (env: NodeJS.ProcessEnv): OidcTokenProvider | undefined => {
  const token = env.OVR_ID_TOKEN;

  if (!token) {
    if (env.GITLAB_CI === "true") {
      throw new CredentialError(
        "OVR_API_KEY isn't set, and this GitLab CI job has no OIDC token. Add `id_tokens: { OVR_ID_TOKEN: { aud: <your OVR URL> } }` to the job, or set OVR_API_KEY.",
      );
    }

    return undefined;
  }

  return {
    name: env.GITLAB_CI === "true" ? "GitLab CI" : "CI",
    getToken: async () => token,
  };
};

const detectOidcProvider = (env: NodeJS.ProcessEnv): OidcTokenProvider | undefined =>
  idTokenVariable(env) ?? githubActions(env);

// Exchange again this long before the upload token expires, so a request never carries an
// expired one.
const REFRESH_BEFORE_EXPIRY_MS = 2 * 60 * 1000;

const ciTokenCredential = (provider: OidcTokenProvider, serverUrl: string): Credential => {
  const audience = serverUrl.replace(/\/+$/, "");
  const exchangeClient = createClient(audience, null);
  let current: Promise<{ token: string; expiresAt: Date }> | undefined;

  const exchange = async () => {
    const oidcToken = await provider.getToken(audience);

    try {
      return await exchangeClient.uploadTokens.exchange({ token: oidcToken });
    } catch (error) {
      if (error instanceof ORPCError && (error.status === 401 || error.status === 403)) {
        throw new CredentialError(
          `OVR didn't accept this ${provider.name} job's OIDC token: ${error.message}. Ask your OVR admin to trust it in OVR_TRUSTED_ISSUERS, or set OVR_API_KEY.`,
        );
      }

      if (error instanceof UnsupportedByServerError) {
        throw new CredentialError(
          "This OVR server can't exchange OIDC tokens yet. Upgrade it, or set OVR_API_KEY.",
        );
      }

      throw error;
    }
  };

  return {
    kind: "ciToken",
    source: `this ${provider.name} job's OIDC token`,
    getToken: async () => {
      const cached = await current?.catch(() => undefined);

      if (!cached || cached.expiresAt.getTime() - Date.now() < REFRESH_BEFORE_EXPIRY_MS) {
        current = exchange();
      }

      return (await current!).token;
    },
  };
};

// The credential for uploading: OVR_API_KEY when it's set, otherwise the CI job's OIDC token,
// from OVR_ID_TOKEN or GitHub Actions.
export const resolveUploadCredential = (
  serverUrl: string,
  env: NodeJS.ProcessEnv = process.env,
): Credential => {
  if (env.OVR_API_KEY) {
    return apiKeyCredential(env.OVR_API_KEY);
  }

  const provider = detectOidcProvider(env);

  if (!provider) {
    throw new CredentialError(
      "Set the OVR_API_KEY environment variable, or run in a CI job OVR trusts: GitHub Actions, or a job that puts its OIDC token in OVR_ID_TOKEN.",
    );
  }

  return ciTokenCredential(provider, serverUrl);
};
