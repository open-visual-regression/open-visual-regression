import { vi } from "vitest";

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
  authType: "token" as const,
  encryptedToken: "encrypted",
  statusChecksEnabled: true,
};

type CommitBuild = Awaited<ReturnType<PublishCommitStatusDeps["findBuilds"]>>[number];

const commitBuild = (overrides: Partial<CommitBuild> = {}): CommitBuild => ({
  id: "build-1",
  processingStatus: "success",
  reviewStatus: "unchanged",
  createdAt: "2026-12-01T10:00:00.000Z",
  combinedStatusCheck: true,
  integration,
  ...overrides,
});

const makeDeps = (overrides: Partial<PublishCommitStatusDeps> = {}): PublishCommitStatusDeps => ({
  getSettings: vi
    .fn<PublishCommitStatusDeps["getSettings"]>()
    .mockResolvedValue({ context: "Visual review" }),
  findBuilds: vi
    .fn<PublishCommitStatusDeps["findBuilds"]>()
    .mockResolvedValue([
      commitBuild(),
      commitBuild({ id: "build-2", createdAt: "2026-12-01T10:05:00.000Z" }),
    ]),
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
        url: "https://api.github.com/repos/acme/web/statuses/abc123",
        body: {
          state: "success",
          context: "Visual review",
          description: "no visual changes",
          target_url: "https://ovr.example.com/commits/abc123",
        },
      }),
    );
    expect(deps.recordPublication).toHaveBeenCalledWith({
      buildId: null,
      commitSha: "abc123",
      context: "Visual review",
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
          state: "pending",
          description: "waiting for every build to upload",
        }),
      }),
    );
  });

  test("counts builds of projects without a git integration", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([
          commitBuild(),
          commitBuild({ id: "build-2", reviewStatus: "rejected", integration: null }),
        ]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledOnce();
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ state: "failure", description: "visual changes rejected" }),
      }),
    );
  });

  test("posts nothing when none of the commit's projects has a git integration", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([commitBuild({ integration: null })]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).not.toHaveBeenCalled();
  });

  test("counts builds of projects with status checks disabled without posting to their repository", async () => {
    const deps = makeDeps({
      findBuilds: vi.fn<PublishCommitStatusDeps["findBuilds"]>().mockResolvedValue([
        commitBuild(),
        commitBuild({
          id: "build-2",
          reviewStatus: "rejected",
          integration: { ...integration, repoIdentifier: "acme/docs", statusChecksEnabled: false },
        }),
      ]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledOnce();
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.github.com/repos/acme/web/statuses/abc123",
        body: expect.objectContaining({ state: "failure" }),
      }),
    );
  });

  test("posts the same status to each repository the commit's builds report to", async () => {
    const deps = makeDeps({
      findBuilds: vi.fn<PublishCommitStatusDeps["findBuilds"]>().mockResolvedValue([
        commitBuild(),
        commitBuild({
          id: "build-2",
          reviewStatus: "needs_review",
          integration: { ...integration, repoIdentifier: "acme/docs" },
        }),
      ]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledTimes(2);
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.github.com/repos/acme/web/statuses/abc123",
        body: expect.objectContaining({ state: "pending" }),
      }),
    );
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://api.github.com/repos/acme/docs/statuses/abc123",
        body: expect.objectContaining({ state: "pending" }),
      }),
    );
  });

  test("leaves out builds of projects that post their own status", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([
          commitBuild(),
          commitBuild({ id: "build-2", reviewStatus: "rejected", combinedStatusCheck: false }),
        ]),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({ body: expect.objectContaining({ state: "success" }) }),
    );
  });

  test("posts nothing when no project on the commit reports to the combined check", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([commitBuild({ combinedStatusCheck: false })]),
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
        commitBuild(),
        commitBuild({
          id: "build-2",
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
        commitBuild({
          integration: { ...integration, authType: "github_app", encryptedToken: null },
        }),
      ]),
      resolveToken: createGitHubAppAuth({ config: githubApp }).resolveToken,
      send,
    });

    await publishCommitStatus(COMMIT, deps);

    expect(github.statusTokens).toEqual(["ghs_1"]);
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
