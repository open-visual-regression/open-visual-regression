import type { GitProvider } from "@ovr/db/schema";

import type {
  Adapter,
  AdapterConfig,
  GitStatusState,
  HttpRequest,
  PublishRequest,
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

export type GitHubAppPermission = {
  key: string;
  label: string;
};

// Installation permissions a GitHub App needs for this adapter to publish.
export const GITHUB_APP_PERMISSIONS: GitHubAppPermission[] = [{ key: "checks", label: "Checks" }];

type CheckRunState =
  | { status: "in_progress" }
  | { status: "completed"; conclusion: "success" | "failure" | "skipped" };

// GitHub shows a check run's latest run per name, so each publish creates a new one.
const toCheckRun = (state: GitStatusState): CheckRunState => {
  switch (state) {
    case "pending":
      return { status: "in_progress" };
    case "success":
      return { status: "completed", conclusion: "success" };
    case "failure":
    case "error":
      return { status: "completed", conclusion: "failure" };
    case "skipped":
      return { status: "completed", conclusion: "skipped" };
  }
};

const buildRequest = (config: AdapterConfig, request: PublishRequest): HttpRequest => ({
  url: `${githubApiBase(config.provider)}/repos/${config.repoIdentifier}/check-runs`,
  headers: headers(config.token),
  body: {
    name: request.context,
    head_sha: request.sha,
    details_url: request.targetUrl,
    ...toCheckRun(request.state),
    output: { title: request.description, summary: request.description },
  },
});

export const githubFamilyAdapter: Adapter = { buildRequest };
