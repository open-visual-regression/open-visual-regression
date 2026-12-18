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
  findSnapshotTotals: vi
    .fn<PublishCommitStatusDeps["findSnapshotTotals"]>()
    .mockResolvedValue({ total: 10, changed: 0, errors: 0 }),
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
          output: expect.objectContaining({ title: "No visible changes" }),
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

  test("lists the latest build of each project, by project name", async () => {
    const web = mocks.build.generateCommitBuild({
      id: "build-web",
      projectId: "project-web",
      projectName: "web",
      reviewStatus: "needs_review",
    });
    const docs = mocks.build.generateCommitBuild({
      id: "build-docs",
      projectId: "project-docs",
      projectName: "docs",
      processingStatus: "processing",
      integration: null,
    });
    const deps = makeDeps({
      findBuilds: vi.fn<PublishCommitStatusDeps["findBuilds"]>().mockResolvedValue([web, docs]),
      findSnapshotTotals: vi
        .fn<PublishCommitStatusDeps["findSnapshotTotals"]>()
        .mockResolvedValue({ total: 12, changed: 3, errors: 1 }),
    });
    await publishCommitStatus(COMMIT, deps);

    const builds = "https://ovr.example.com/projects";
    expect(deps.findSnapshotTotals).toHaveBeenCalledExactlyOnceWith("build-web");
    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          output: {
            title: "Analyzing visual changes",
            summary: [
              "### [View in Open Visual Regression](https://ovr.example.com/commits/abc123)",
              "",
              "| Project | Status | Total | Changed | Errors | |",
              "| --- | --- | ---: | ---: | ---: | --- |",
              `| docs | ⏳ Analyzing visual changes | – | – | – | [View](${builds}/project-docs/builds/build-docs) |`,
              `| web | ⏳ Visual changes need review | 12 | 3 | 1 | [View](${builds}/project-web/builds/build-web?status=needs_review) |`,
            ].join("\n"),
          },
        }),
      }),
    );
  });

  test("adds up how many snapshots changed across the builds in the title", async () => {
    const deps = makeDeps({
      findBuilds: vi
        .fn<PublishCommitStatusDeps["findBuilds"]>()
        .mockResolvedValue([
          mocks.build.generateCommitBuild({ reviewStatus: "needs_review" }),
          mocks.build.generateCommitBuild({ reviewStatus: "needs_review" }),
        ]),
      findSnapshotTotals: vi
        .fn<PublishCommitStatusDeps["findSnapshotTotals"]>()
        .mockResolvedValue({ total: 12, changed: 3, errors: 0 }),
    });
    await publishCommitStatus(COMMIT, deps);

    expect(deps.send).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          output: expect.objectContaining({
            title: "Visual changes need review: 6 of 24 snapshots changed",
          }),
        }),
      }),
    );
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
          output: expect.objectContaining({ title: "Waiting for every build to upload" }),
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
          output: expect.objectContaining({ title: "Visual changes rejected" }),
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
