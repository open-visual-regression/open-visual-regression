import type { GitProvider } from "@ovr/db/schema";

import type {
  Adapter,
  AdapterConfig,
  GitStatusState,
  HttpRequest,
  PublishRequest,
} from "../publisher";
import { renderCheckRunOutput } from "./githubCheckRunOutput";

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
  key: "checks";
  label: string;
};

// What a token needs to be granted for this adapter to publish, with the names GitHub shows.
export const GITHUB_REQUIRED_PERMISSIONS: GitHubPermission[] = [{ key: "checks", label: "Checks" }];

type CheckRunState =
  | { status: "in_progress" }
  | { status: "completed"; conclusion: "success" | "failure" | "skipped" };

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

// GitHub shows the latest run for each name, so every update creates a new run.
// Only GitHub App installation tokens can create check runs.
const buildRequest = (config: AdapterConfig, request: PublishRequest): HttpRequest => ({
  url: `${githubApiBase(config.provider)}/repos/${config.repoIdentifier}/check-runs`,
  headers: headers(config.token),
  body: {
    name: request.context,
    head_sha: request.sha,
    details_url: request.targetUrl,
    ...toCheckRun(request.state),
    output: renderCheckRunOutput(request),
  },
});

export const githubFamilyAdapter: Adapter = { buildRequest };
