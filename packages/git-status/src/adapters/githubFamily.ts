import type { GitProvider } from "@ovr/db/schema";

import type {
  Adapter,
  AdapterConfig,
  HttpRequest,
  PublishRequest,
  VerifyRequest,
} from "../publisher";

const GITHUB_API_VERSION = "2022-11-28";

const headers = (token: string): Record<string, string> => ({
  authorization: `Bearer ${token}`,
  accept: "application/json",
  "x-github-api-version": GITHUB_API_VERSION,
});

export const githubApiBase = (provider: GitProvider): string => {
  switch (provider) {
    case "github":
      return "https://api.github.com";
  }
};

export type GitHubPermission = {
  key: "statuses" | "checks";
  label: string;
};

// What a token needs to be granted for this adapter to publish, with the names GitHub shows.
export const GITHUB_REQUIRED_PERMISSIONS: GitHubPermission[] = [
  { key: "statuses", label: "Commit statuses" },
  { key: "checks", label: "Checks" },
];

const buildRequest = (config: AdapterConfig, request: PublishRequest): HttpRequest => ({
  url: `${githubApiBase(config.provider)}/repos/${config.repoIdentifier}/statuses/${request.sha}`,
  headers: headers(config.token),
  body: {
    state: request.state,
    context: request.context,
    description: request.description,
    target_url: request.targetUrl,
  },
});

const buildVerifyRequest = (config: AdapterConfig): VerifyRequest => ({
  url: `${githubApiBase(config.provider)}/repos/${config.repoIdentifier}`,
  headers: headers(config.token),
});

export const githubFamilyAdapter: Adapter = { buildRequest, buildVerifyRequest };
