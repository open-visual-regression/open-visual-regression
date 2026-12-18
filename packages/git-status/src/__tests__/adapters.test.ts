import { describe, expect, it } from "vitest";

import { resolveAdapter } from "../adapters";
import type { AdapterConfig, GitStatusState, PublishRequest } from "../publisher";

const config: AdapterConfig = {
  provider: "github",
  repoIdentifier: "acme/web",
  token: "t",
};

const request: PublishRequest = {
  sha: "abc123",
  state: "pending",
  context: "ovr/visual-review",
  description: "visual changes need review",
  targetUrl: "https://ovr.example.com/projects/p/builds/b",
};

describe("github-family adapter", () => {
  it("creates a check run on api.github.com for github", () => {
    const built = resolveAdapter("github").buildRequest(config, request);

    expect(built.url).toBe("https://api.github.com/repos/acme/web/check-runs");
    expect(built.headers.authorization).toBe("Bearer t");
    expect(built.body).toEqual({
      name: "ovr/visual-review",
      head_sha: "abc123",
      details_url: "https://ovr.example.com/projects/p/builds/b",
      status: "in_progress",
      output: { title: "visual changes need review", summary: "visual changes need review" },
    });
  });

  it("renders the request's summary as the check run output", () => {
    const url = "https://ovr.example.com/projects/p/builds/b";
    const { body } = resolveAdapter("github").buildRequest(config, {
      ...request,
      summary: { url, totals: null, builds: [] },
    });

    expect(body.output).toEqual({
      title: "Visual changes need review",
      summary: expect.stringContaining(`### [View in Open Visual Regression](${url})`),
    });
  });

  it.each<[GitStatusState, Record<string, string>]>([
    ["pending", { status: "in_progress" }],
    ["success", { status: "completed", conclusion: "success" }],
    ["failure", { status: "completed", conclusion: "failure" }],
    ["error", { status: "completed", conclusion: "failure" }],
    ["skipped", { status: "completed", conclusion: "skipped" }],
  ])("reports %s as %o", (state, expected) => {
    const { body } = resolveAdapter("github").buildRequest(config, { ...request, state });

    expect({ status: body.status, conclusion: body.conclusion }).toEqual({
      conclusion: undefined,
      ...expected,
    });
  });
});
