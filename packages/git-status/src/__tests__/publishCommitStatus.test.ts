import { vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { resolveAdapter } from "../adapters";
import { createGitHubAppAuth } from "../authMethods/githubApp";
import { publishCommitStatus, type PublishCommitStatusDeps } from "../publishCommitStatus";
import { send } from "../publisher";
import { GitStatusPublishError } from "../sendStatus";
import { describe, expect, test } from "./fixtures";

const COMMIT = { organizationId: "org-1", commitSha: "abc123" };

const integration = {
  provider: "github" as const,
  repoIdentifier: "acme/web",
  authType: "github_app" as const,
  statusChecksEnabled: true,
};

const makeDeps = (overrides: Partial<PublishCommitStatusDeps> = {}): PublishCommitStatusDeps => ({
  findBuilds: vi
    .fn<PublishCommitStatusDeps["findBuilds"]>()
    .mockResolvedValue([mocks.build.generateCommitBuild(), mocks.build.generateCommitBuild()]),
  isFinalized: vi.fn<PublishCommitStatusDeps["isFinalized"]>().mockResolvedValue(true),
  recordPublication: vi
    .fn<PublishCommitStatusDeps["recordPublication"]>()
    .mockResolvedValue(undefined),
  resolveAdapter,
  resolveToken: vi
    .fn<PublishCommitStatusDeps["resolveToken"]>()
    .mockResolvedValue({ ok: true, token: "plain-token" }),
  send: vi
    .fn<PublishCommitStatusDeps["send"]>()
    .mockResolvedValue({ outcome: "ok", httpStatus: 201, retryable: false }),
  baseUrl: "https://ovr.example.com",
  ...overrides,
});

describe("publishCommitStatus", () => {
  test("posts one status for the commit's builds, linked to the commit", async () => {
    const deps = makeDeps();
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledOnce();
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.github.com/repos/acme/web/check-runs",
        body: {
          name: "Open Visual Regression",
          head_sha: "abc123",
          details_url: "https://ovr.example.com/commits/abc123",
          status: "completed",
          conclusion: "success",
          output: { title: "no visible changes", summary: "no visible changes" },
        },
      }),
    );
    expect(deps.recordPublication).toHaveBeenCalledWith({
      buildId: null,
      commitSha: "abc123",
      context: "Open Visual Regression",
      state: "success",
      outcome: "ok",
      httpStatus: 201,
      error: null,
    });
  });

  test("stays pending until the commit is finalized", async () => {
    const deps = makeDeps({
      isFinalized: vi.fn<PublishCommitStatusDeps["isFinalized"]>().mockResolvedValue(false),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          status: "in_progress",
          output: expect.objectContaining({ title: "waiting for every build to upload" }),
        }),
      }),
    );
  });

  test("counts builds of projects without a git integration", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([
          mocks.build.generateCommitBuild(),
          mocks.build.generateCommitBuild({ reviewStatus: "rejected", integration: null }),
        ]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledOnce();
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          conclusion: "failure",
          output: expect.objectContaining({ title: "visual changes rejected" }),
        }),
      }),
    );
  });

  test("posts nothing when none of the commit's projects has a git integration", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([mocks.build.generateCommitBuild({ integration: null })]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).not.toHaveBeenCalled();
  });

  test("counts builds of projects with status checks disabled without posting to their repository", async () => {
    const deps = makeDeps({
      findBuilds: vi.fn<PublishCommitStatusDeps["findBuilds"]>().mockResolvedValue([
        mocks.build.generateCommitBuild(),
        mocks.build.generateCommitBuild({
          reviewStatus: "rejected",
          integration: {
            ...integration,
            repoIdentifier: "acme/docs",
            statusChecksEnabled: false,
          },
        }),
      ]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledOnce();
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.github.com/repos/acme/web/check-runs",
        body: expect.objectContaining({ conclusion: "failure" }),
      }),
    );
  });

  test("posts the same status to each repository the commit's builds report to", async () => {
    const deps = makeDeps({
      findBuilds: vi.fn<PublishCommitStatusDeps["findBuilds"]>().mockResolvedValue([
        mocks.build.generateCommitBuild(),
        mocks.build.generateCommitBuild({
          reviewStatus: "needs_review",
          integration: { ...integration, repoIdentifier: "acme/docs" },
        }),
      ]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledTimes(2);
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.github.com/repos/acme/web/check-runs",
        body: expect.objectContaining({ status: "in_progress" }),
      }),
    );
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.github.com/repos/acme/docs/check-runs",
        body: expect.objectContaining({ status: "in_progress" }),
      }),
    );
  });

  test("leaves out builds of projects that post their own status", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([
          mocks.build.generateCommitBuild(),
          mocks.build.generateCommitBuild({ reviewStatus: "rejected", combinedStatusCheck: false }),
        ]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ conclusion: "success" }) }),
    );
  });

  test("posts nothing when no project on the commit reports to the combined check", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([mocks.build.generateCommitBuild({ combinedStatusCheck: false })]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).not.toHaveBeenCalled();
  });

  test("posts nothing for a commit with no builds from a connected project", async () => {
    const deps = makeDeps({
      findBuilds: vi.fn<PublishCommitStatusDeps["findBuilds"]>().mockResolvedValue([]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).not.toHaveBeenCalled();
  });

  test("posts to the other repositories before throwing so the job retries", async () => {
    const send = vi
      .fn<PublishCommitStatusDeps["send"]>()
      .mockResolvedValueOnce({ outcome: "error", httpStatus: 502, retryable: true })
      .mockResolvedValueOnce({ outcome: "ok", httpStatus: 201, retryable: false });
    const deps = makeDeps({
      findBuilds: vi.fn<PublishCommitStatusDeps["findBuilds"]>().mockResolvedValue([
        mocks.build.generateCommitBuild(),
        mocks.build.generateCommitBuild({
          integration: { ...integration, repoIdentifier: "acme/docs" },
        }),
      ]),
      send,
    });

    await expect(publishCommitStatus(COMMIT, deps)).rejects.toThrow(GitStatusPublishError);
    expect(send).toHaveBeenCalledTimes(2);
  });

  test("publishes as a GitHub App installation", async ({ githubApp, github }) => {
    const deps = makeDeps({
      findBuilds: vi.fn<PublishCommitStatusDeps["findBuilds"]>().mockResolvedValue([
        mocks.build.generateCommitBuild({
          integration,
        }),
      ]),
      resolveToken: createGitHubAppAuth({ config: githubApp }).resolveToken,
      send,
    });

    await publishCommitStatus(COMMIT, deps);

    expect(github.checkRunTokens).toEqual(["ghs_1"]);
    expect(deps.recordPublication).toHaveBeenCalledWith(
      expect.objectContaining({ buildId: null, outcome: "ok", httpStatus: 201 }),
    );
  });

  describe("metrics", () => {
    test("counts the combined status like any other", async ({ metrics }) => {
      await publishCommitStatus(COMMIT, makeDeps());

      expect(await metrics.scrape()).toContain(
        'ovr_git_status_publications_total{provider="github",state="success",outcome="ok"} 1',
      );
    });
  });
});
