import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { v7 as uuidv7 } from "uuid";
import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { organization, projects, user } from "@ovr/db/schema";
import { QueueUnavailableError } from "@ovr/queue";
import { enqueueExtract } from "@ovr/queue/producer";
import { storage } from "@ovr/storage";

import { auth } from "@/lib/auth/auth";
import { API_KEY_PREFIX } from "@/lib/auth/tokens";
import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";
import { asBearer } from "@/lib/testing/headers";

vi.mock("next/headers");
vi.mock("@ovr/queue/producer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ovr/queue/producer")>();
  return {
    ...actual,
    enqueueExtract: vi.fn<typeof actual.enqueueExtract>(actual.enqueueExtract),
  };
});

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "A test project",
  gitMainBranch: "main",
};

const VIEWPORTS = [{ name: "desktop", browser: "chromium" as const, viewportWidth: 1280 }];

const setApiKeyHeader = (key?: string) => {
  vi.mocked(headers).mockResolvedValue(new Headers(key ? { authorization: `Bearer ${key}` } : {}));
};

const createProjectWithApiKey = async () => {
  const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
  const projectId = addResult!.projectId;

  const [, keyResult] = await serverClient.apiKeys.create({ projectId, name: "ci" });

  return { projectId, apiKey: keyResult!.key };
};

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const seedBuildCreatedAt = (projectId: string, createdAt: string) =>
  dbClient.builds.create({
    projectId,
    branch: "main",
    commitSha: "a".repeat(40),
    artifactPath: "builds/seed/artifact",
    createdAt,
  });

describe("builds", () => {
  describe("createBuild", () => {
    test("should return UNAUTHORIZED when no api key is provided", async () => {
      setApiKeyHeader();

      const [error] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return UNAUTHORIZED for an invalid api key", async () => {
      setApiKeyHeader("ovr_api_key_invalid");

      const [error] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return UNAUTHORIZED for a bearer forwarded by an sso proxy", async () => {
      setApiKeyHeader(
        "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwMDB1MSIsImVtYWlsIjoidXNlckBleGFtcGxlLmNvbSJ9.c2lnbmF0dXJl",
      );

      const [error] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("cancels the previous in-flight build on the branch it is pushed to", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, superseded] = await serverClient.builds.createBuild({
        branch: "feature/checkout",
        commitSha: "a".repeat(40),
      });

      const [, latest] = await serverClient.builds.createBuild({
        branch: "feature/checkout",
        commitSha: "b".repeat(40),
      });

      expect(await dbClient.builds.findById(superseded!.buildId)).toMatchObject({
        processingStatus: "canceled",
        canceledBy: null,
      });
      expect(await dbClient.builds.findById(latest!.buildId)).toMatchObject({
        processingStatus: "queued",
      });
    });

    test("creates a queued build under the project the key is scoped to", async ({ admin: _ }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();

      setApiKeyHeader(apiKey);

      const [error, result] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error).toBeNull();
      expect(result?.buildId).toBeTruthy();
      expect(result?.uploadUrl).toContain("http");

      const build = await dbClient.builds.findById(result!.buildId);
      expect(build).toMatchObject({
        projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        processingStatus: "queued",
        reviewStatus: "not_required",
      });
    });

    test("records the build's pull request number", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [error, result] = await serverClient.builds.createBuild({
        branch: "feature/checkout",
        commitSha: "a".repeat(40),
        pullRequestNumber: 42,
      });

      expect(error).toBeNull();
      expect(await dbClient.builds.findById(result!.buildId)).toMatchObject({
        pullRequestNumber: 42,
      });
    });
  });

  describe("createBuild with a key whose creator was deleted", () => {
    const createOrphanedKey = async (projectId: string) => {
      const [creator] = await db
        .insert(user)
        .values({ id: uuidv7(), name: "Departed Admin", email: `${uuidv7()}@example.com` })
        .returning();
      const { key } = await auth.api.createApiKey({
        body: { name: "ci", prefix: API_KEY_PREFIX, userId: creator!.id, metadata: { projectId } },
      });
      await db.delete(user).where(eq(user.id, creator!.id));
      return key;
    };

    test("still uploads, and the build has no creator", async ({ admin: _ }) => {
      const [, added] = await serverClient.projects.add(TEST_PROJECT);
      setApiKeyHeader(await createOrphanedKey(added!.projectId));

      const [error, result] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error).toBeNull();
      expect(await dbClient.builds.findById(result!.buildId)).toMatchObject({ createdBy: null });
    });

    test("still lets the client retry a pending upload", async ({ admin: _ }) => {
      const [, added] = await serverClient.projects.add(TEST_PROJECT);
      setApiKeyHeader(await createOrphanedKey(added!.projectId));
      const input = { buildId: uuidv7(), branch: "main", commitSha: "a".repeat(40) };

      await serverClient.builds.createBuild(input);
      const [error, retried] = await serverClient.builds.createBuild(input);

      expect(error).toBeNull();
      expect(retried?.buildId).toBe(input.buildId);
    });
  });

  describe("createBuild retries", () => {
    test("returns the same build when the client retries with the same build id", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);
      const input = { buildId: uuidv7(), branch: "main", commitSha: "a".repeat(40) };

      const [firstError, first] = await serverClient.builds.createBuild(input);
      const [retryError, retried] = await serverClient.builds.createBuild(input);

      expect(firstError).toBeNull();
      expect(retryError).toBeNull();
      expect(first?.buildId).toBe(input.buildId);
      expect(retried?.buildId).toBe(input.buildId);
    });

    test("should not hand out an upload url for a build whose upload was confirmed", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);
      const input = { buildId: uuidv7(), branch: "main", commitSha: "a".repeat(40) };

      await serverClient.builds.createBuild(input);
      const build = await dbClient.builds.findById(input.buildId);
      await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");
      await serverClient.builds.confirmUpload({
        buildId: input.buildId,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
      });

      const [error, result] = await serverClient.builds.createBuild(input);

      expect(error?.code).toBe("CONFLICT");
      expect(result).toBeUndefined();
    });

    test("should return CONFLICT when the build id belongs to another project", async ({
      admin: _,
    }) => {
      const projectA = await createProjectWithApiKey();
      const projectB = await createProjectWithApiKey();
      const input = { buildId: uuidv7(), branch: "main", commitSha: "a".repeat(40) };

      setApiKeyHeader(projectA.apiKey);
      await serverClient.builds.createBuild(input);

      setApiKeyHeader(projectB.apiKey);
      const [error] = await serverClient.builds.createBuild(input);

      expect(error?.code).toBe("CONFLICT");
    });
  });

  describe("confirmUpload", () => {
    test("should return UNAUTHORIZED when no api key is provided", async () => {
      setApiKeyHeader();

      const [error] = await serverClient.builds.confirmUpload({
        buildId: crypto.randomUUID(),
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
      });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return NOT_FOUND for a build outside the key's project", async ({ admin: _ }) => {
      const projectA = await createProjectWithApiKey();
      const projectB = await createProjectWithApiKey();

      setApiKeyHeader(projectB.apiKey);
      const [, createResult] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      setApiKeyHeader(projectA.apiKey);
      const [error] = await serverClient.builds.confirmUpload({
        buildId: createResult!.buildId,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should return PRECONDITION_FAILED when the artifact was never uploaded", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      const [error] = await serverClient.builds.confirmUpload({
        buildId: createResult!.buildId,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
      });

      expect(error?.code).toBe("PRECONDITION_FAILED");
    });

    test("enqueues extraction once the artifact has been uploaded", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });
      const buildId = createResult!.buildId;

      const build = await dbClient.builds.findById(buildId);
      await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");

      const [error, result] = await serverClient.builds.confirmUpload({
        buildId,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
      });

      expect(error).toBeNull();
      expect(result).toEqual({ ok: true });
    });

    test("should return SERVICE_UNAVAILABLE and then CONFLICT with the reason when the queue is down", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });
      const buildId = createResult!.buildId;

      const build = await dbClient.builds.findById(buildId);
      await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");
      vi.mocked(enqueueExtract).mockRejectedValueOnce(new QueueUnavailableError());

      const input = {
        buildId,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
      };

      const [error] = await serverClient.builds.confirmUpload(input);
      expect(error?.code).toBe("SERVICE_UNAVAILABLE");

      const [retryError] = await serverClient.builds.confirmUpload(input);
      expect(retryError?.code).toBe("CONFLICT");
      expect(retryError?.message).toBe(
        "this build has already failed: The build queue is unavailable: could not reach Redis",
      );
    });

    test("records the targets the uploader marked unaffected", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "feature/checkout",
        commitSha: "a".repeat(40),
      });
      const buildId = createResult!.buildId;

      const build = await dbClient.builds.findById(buildId);
      await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");

      const [error] = await serverClient.builds.confirmUpload({
        buildId,
        targets: [
          { id: "story-a", title: "Story", name: "A" },
          { id: "story-b", title: "Story", name: "B" },
        ],
        viewports: VIEWPORTS,
        unaffectedTargetIds: ["story-b"],
      });

      expect(error).toBeNull();
      expect(await dbClient.buildExtractDefaults.findByBuild(buildId)).toMatchObject({
        unaffectedTargetIds: ["story-b"],
      });
    });

    test("records the targets the uploader marked unaffected since the parent build", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "feature/b",
        commitSha: "b".repeat(40),
        baseBranch: "feature/a",
        baseCommitShas: ["a".repeat(40)],
      });
      const buildId = createResult!.buildId;

      const build = await dbClient.builds.findById(buildId);
      await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");

      const [error] = await serverClient.builds.confirmUpload({
        buildId,
        targets: [
          { id: "story-a", title: "Story", name: "A" },
          { id: "story-b", title: "Story", name: "B" },
        ],
        viewports: VIEWPORTS,
        unaffectedSinceParentTargetIds: ["story-b"],
      });

      expect(error).toBeNull();
      expect(await dbClient.stackedBuilds.findUnaffectedSinceParent(buildId)).toEqual(["story-b"]);
    });

    test("records the uploader's wait before capture, defaulting to none", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const confirm = async (waitForTimeout?: number) => {
        const [, createResult] = await serverClient.builds.createBuild({
          branch: "main",
          commitSha: "a".repeat(40),
        });
        const buildId = createResult!.buildId;
        const build = await dbClient.builds.findById(buildId);
        await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");

        const [error] = await serverClient.builds.confirmUpload({
          buildId,
          targets: [{ id: "story-a", title: "Story", name: "A" }],
          viewports: VIEWPORTS,
          waitForTimeout,
        });
        expect(error).toBeNull();

        return dbClient.buildExtractDefaults.findByBuild(buildId);
      };

      expect(await confirm(1500)).toMatchObject({ waitForTimeout: 1500 });
      expect(await confirm()).toMatchObject({ waitForTimeout: 0 });
    });

    test("records the uploader's screenshot stability, defaulting to auto", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const confirm = async (screenshotStability?: "auto" | "always" | "off") => {
        const [, createResult] = await serverClient.builds.createBuild({
          branch: "main",
          commitSha: "a".repeat(40),
        });
        const buildId = createResult!.buildId;
        const build = await dbClient.builds.findById(buildId);
        await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");

        const [error] = await serverClient.builds.confirmUpload({
          buildId,
          targets: [{ id: "story-a", title: "Story", name: "A" }],
          viewports: VIEWPORTS,
          screenshotStability,
        });
        expect(error).toBeNull();

        return dbClient.buildExtractDefaults.findByBuild(buildId);
      };

      expect(await confirm("off")).toMatchObject({ screenshotStability: "off" });
      expect(await confirm()).toMatchObject({ screenshotStability: "auto" });
    });

    test("records which external hosts the uploader blocks, blocking none by default", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const confirm = async (blockExternalRequests?: boolean | { allow: string[] }) => {
        const [, createResult] = await serverClient.builds.createBuild({
          branch: "main",
          commitSha: "a".repeat(40),
        });
        const buildId = createResult!.buildId;
        const build = await dbClient.builds.findById(buildId);
        await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");

        const [error] = await serverClient.builds.confirmUpload({
          buildId,
          targets: [{ id: "story-a", title: "Story", name: "A" }],
          viewports: VIEWPORTS,
          blockExternalRequests,
        });
        expect(error).toBeNull();

        return (await dbClient.buildExtractDefaults.findByBuild(buildId))?.externalRequestAllowlist;
      };

      expect(await confirm()).toBeNull();
      expect(await confirm(true)).toEqual([]);
      expect(await confirm({ allow: ["images.example.com"] })).toEqual(["images.example.com"]);
    });

    test("should reject an allowed host that isn't a host", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [error] = await serverClient.builds.confirmUpload({
        buildId: crypto.randomUUID(),
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
        blockExternalRequests: { allow: ["https://images.example.com/"] },
      });

      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should reject a wait before capture longer than 30 seconds", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [error] = await serverClient.builds.confirmUpload({
        buildId: crypto.randomUUID(),
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
        waitForTimeout: 30_001,
      });

      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should reject an unknown screenshot stability", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [error] = await serverClient.builds.confirmUpload({
        buildId: crypto.randomUUID(),
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
        screenshotStability: "sometimes" as "auto",
      });

      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should return CONFLICT when a newer build superseded this one mid-upload", async ({
      admin: _,
    }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "feature/checkout",
        commitSha: "a".repeat(40),
      });
      const buildId = createResult!.buildId;

      const build = await dbClient.builds.findById(buildId);
      await storage.uploadFile(build!.artifactPath, Buffer.from(""), "application/gzip");

      await serverClient.builds.createBuild({
        branch: "feature/checkout",
        commitSha: "b".repeat(40),
      });

      const [error] = await serverClient.builds.confirmUpload({
        buildId,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
      });

      expect(error?.code).toBe("CONFLICT");
    });
  });

  describe("findAncestorBuild", () => {
    test("should return UNAUTHORIZED when no api key is provided", async () => {
      setApiKeyHeader();

      const [error] = await serverClient.builds.findAncestorBuild({ commitShas: ["a"] });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("finds the key's project's main build among the given commits", async ({ admin }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();
      const { apiKey: otherApiKey } = await createProjectWithApiKey();
      const project = await dbClient.projects.findById(projectId);
      const build = await dbClient.builds.create({
        projectId,
        branch: project!.gitMainBranch,
        commitSha: "c".repeat(40),
        processingStatus: "success",
        artifactPath: "builds/seed/artifact",
        createdBy: admin.id,
      });

      setApiKeyHeader(apiKey);
      const [error, result] = await serverClient.builds.findAncestorBuild({
        commitShas: ["d".repeat(40), "c".repeat(40)],
      });
      expect(error).toBeNull();
      expect(result).toEqual({
        build: { id: build!.id, commitSha: "c".repeat(40) },
        mainBranch: "main",
      });

      setApiKeyHeader(otherApiKey);
      const [, otherResult] = await serverClient.builds.findAncestorBuild({
        commitShas: ["c".repeat(40)],
      });
      expect(otherResult).toEqual({ build: null, mainBranch: "main" });
    });
  });

  describe("getBuildStatus", () => {
    test("should return UNAUTHORIZED when no api key is provided", async () => {
      setApiKeyHeader();

      const [error] = await serverClient.builds.getBuildStatus({ buildId: crypto.randomUUID() });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("returns the build status for a build in the key's project", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      const [error, result] = await serverClient.builds.getBuildStatus({
        buildId: createResult!.buildId,
      });

      expect(error).toBeNull();
      expect(result?.status).toBe("queued");
      expect(result?.reviewUrl).toBeUndefined();
    });

    test("names the branch whose build a stacked build waits for", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "feature/b",
        commitSha: "b".repeat(40),
        baseBranch: "feature/a",
        baseCommitShas: ["a".repeat(40)],
      });

      const [, result] = await serverClient.builds.getBuildStatus({
        buildId: createResult!.buildId,
      });

      expect(result).toEqual({ status: "queued", waitingFor: "feature/a" });
    });

    test("returns a reviewUrl when the build needs review", async ({ admin: _ }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [, createResult] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });
      const buildId = createResult!.buildId;

      await dbClient.builds.updateResult(buildId, {
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      const [error, result] = await serverClient.builds.getBuildStatus({ buildId });

      expect(error).toBeNull();
      expect(result?.status).toBe("needs_review");
      expect(result?.reviewUrl).toBe(
        `http://localhost:3000/projects/${projectId}/builds/${buildId}`,
      );
    });

    test("returns FORBIDDEN for a build belonging to a different project", async ({ admin: _ }) => {
      const projectA = await createProjectWithApiKey();
      const projectB = await createProjectWithApiKey();

      setApiKeyHeader(projectB.apiKey);
      const [, createResult] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      setApiKeyHeader(projectA.apiKey);
      const [error] = await serverClient.builds.getBuildStatus({ buildId: createResult!.buildId });

      expect(error?.code).toBe("FORBIDDEN");
    });
  });

  describe("cancel", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      vi.mocked(headers).mockResolvedValue(new Headers());

      const [error] = await serverClient.builds.cancel({ buildId: uuidv7() });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("cancels an in-progress build and records the canceling user", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        processingStatus: "processing",
      });

      const [error, result] = await serverClient.builds.cancel({ buildId: build!.id });

      expect(error).toBeNull();
      expect(result).toEqual({ ok: true });
      expect(await dbClient.builds.findById(build!.id)).toMatchObject({
        processingStatus: "canceled",
        canceledBy: admin.id,
      });
    });

    test("should return CONFLICT when the build has already finished", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        processingStatus: "success",
      });

      const [error] = await serverClient.builds.cancel({ buildId: build!.id });

      expect(error?.code).toBe("CONFLICT");
    });

    test("should return NOT_FOUND for a build outside the user's organization", async ({
      admin: _,
    }) => {
      const [error] = await serverClient.builds.cancel({ buildId: uuidv7() });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should return FORBIDDEN for a viewer", async ({ viewer: _ }) => {
      const [error] = await serverClient.builds.cancel({ buildId: uuidv7() });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should let an access token that can write builds cancel a build", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        processingStatus: "processing",
      });
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { builds: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.builds.cancel({ buildId: build!.id });

      expect(error).toBeNull();
      expect(await dbClient.builds.findById(build!.id)).toMatchObject({
        processingStatus: "canceled",
        canceledBy: admin.id,
      });
    });

    test("should return FORBIDDEN for an access token that can only read builds", async ({
      admin: _,
    }) => {
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error] = await serverClient.builds.cancel({ buildId: uuidv7() });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return FORBIDDEN for a viewer's access token", async ({ viewer: _ }) => {
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { builds: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.builds.cancel({ buildId: uuidv7() });

      expect(error?.code).toBe("FORBIDDEN");
    });
  });

  describe("rebuild", () => {
    const seedRebuildableBuild = async (projectId: string, userId: string) => {
      const build = await dbClient.builds.create({
        projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: `${projectId}/builds/seed/artifact.tar.gz`,
        createdBy: userId,
        processingStatus: "success",
      });

      await storage.uploadFile(build!.artifactPath, Buffer.from("artifact"), "application/gzip");
      await dbClient.buildExtractDefaults.create({
        buildId: build!.id,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
        diffThreshold: 0.05,
      });

      return build!;
    };

    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      vi.mocked(headers).mockResolvedValue(new Headers());

      const [error] = await serverClient.builds.rebuild({ buildId: uuidv7() });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN for a viewer", async ({ viewer: _ }) => {
      const [error] = await serverClient.builds.rebuild({ buildId: uuidv7() });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should let an access token that can write builds rebuild a build", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await seedRebuildableBuild(project!.projectId, admin.id);
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { builds: ["write"] },
      });

      asBearer(token!.token);

      const [error, result] = await serverClient.builds.rebuild({ buildId: build.id });

      expect(error).toBeNull();
      expect(await dbClient.builds.findById(result!.buildId)).toMatchObject({
        processingStatus: "queued",
        createdBy: admin.id,
      });
    });

    test("should return FORBIDDEN for an access token that can only read builds", async ({
      admin: _,
    }) => {
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error] = await serverClient.builds.rebuild({ buildId: uuidv7() });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return FORBIDDEN for a viewer's access token", async ({ viewer: _ }) => {
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { builds: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.builds.rebuild({ buildId: uuidv7() });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return NOT_FOUND for a build outside the user's organization", async ({
      admin: _,
    }) => {
      const [error] = await serverClient.builds.rebuild({ buildId: uuidv7() });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("rebuilds the build and returns the new build's id", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await seedRebuildableBuild(project!.projectId, admin.id);

      const [error, result] = await serverClient.builds.rebuild({ buildId: build.id });

      expect(error).toBeNull();
      expect(result?.buildId).not.toBe(build.id);
      expect(await dbClient.builds.findById(result!.buildId)).toMatchObject({
        commitSha: build.commitSha,
        processingStatus: "queued",
        createdBy: admin.id,
      });
    });

    test("should return CONFLICT when the build is still running", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await seedRebuildableBuild(project!.projectId, admin.id);
      await dbClient.builds.updateProcessingStatus(build.id, "processing");

      const [error] = await serverClient.builds.rebuild({ buildId: build.id });

      expect(error?.code).toBe("CONFLICT");
    });

    test("should return CONFLICT when a newer build has landed on the branch", async ({
      admin,
    }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await seedRebuildableBuild(project!.projectId, admin.id);
      await seedRebuildableBuild(project!.projectId, admin.id);

      const [error] = await serverClient.builds.rebuild({ buildId: build.id });

      expect(error?.code).toBe("CONFLICT");
      expect(error?.message).toContain("newer build");
    });

    test("should return PRECONDITION_FAILED when the artifact has been purged", async ({
      admin,
    }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await seedRebuildableBuild(project!.projectId, admin.id);
      await storage.deleteFile(build.artifactPath);

      const [error] = await serverClient.builds.rebuild({ buildId: build.id });

      expect(error?.code).toBe("PRECONDITION_FAILED");
    });
  });

  describe("list", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      vi.mocked(headers).mockResolvedValue(new Headers());

      const [error] = await serverClient.builds.list();

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return an empty list when the organization has no builds", async ({
      admin: _,
    }) => {
      const [error, result] = await serverClient.builds.list();

      expect(error).toBeNull();
      expect(result?.builds).toHaveLength(0);
      expect(result?.total).toBe(0);
    });

    test("should be accessible to a non-admin user", async ({ reviewer: _ }) => {
      const [error] = await serverClient.builds.list();

      expect(error).toBeNull();
    });

    test("should return builds across all projects in the organization, most recent first", async ({
      admin,
    }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      const older = await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        createdAt: "2024-01-01T00:00:00.000Z",
      });

      const newer = await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
        createdAt: "2024-01-02T00:00:00.000Z",
      });

      const [error, result] = await serverClient.builds.list();

      expect(error).toBeNull();
      expect(result?.total).toBe(2);
      expect(result?.builds.map((build) => build.id)).toEqual([newer!.id, older!.id]);
      expect(result?.builds[0]).toMatchObject({
        project: { id: projectB!.projectId, name: "Project B" },
        branch: "main",
        commitSha: "b".repeat(40),
        status: "queued",
      });
    });

    test("should only return builds for the given projects", async ({ admin }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const buildB = await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.list({ projectIds: [projectB!.projectId] });

      expect(error).toBeNull();
      expect(result?.total).toBe(1);
      expect(result?.builds.map((build) => build.id)).toEqual([buildB!.id]);
    });

    test("should only return builds for the given commit shas", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const matchingBuild = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.list({ commitShas: ["b".repeat(40)] });

      expect(error).toBeNull();
      expect(result?.total).toBe(1);
      expect(result?.builds.map((build) => build.id)).toEqual([matchingBuild!.id]);
    });

    test("should find a build by its short commit sha", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const matchingBuild = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.list({ commitShas: ["bbbbbbb"] });

      expect(error).toBeNull();
      expect(result?.builds.map((build) => build.id)).toEqual([matchingBuild!.id]);
    });

    test("should only return builds with a name matching the search term", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      const matchingBuild = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        name: "fix: cart total rounding",
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        name: "feat: add checkout flow",
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.list({ search: "cart" });

      expect(error).toBeNull();
      expect(result?.total).toBe(1);
      expect(result?.builds.map((build) => build.id)).toEqual([matchingBuild!.id]);
    });

    test("should only return builds matching the given processing status", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const successBuild = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });
      await dbClient.builds.updateProcessingStatus(successBuild!.id, "success");

      const [error, result] = await serverClient.builds.list({ processingStatus: "success" });

      expect(error).toBeNull();
      expect(result?.builds.map((build) => build.id)).toEqual([successBuild!.id]);
    });

    test("should paginate with the limit and cursor params", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      const created = [];
      for (let i = 0; i < 3; i++) {
        created.push(
          await dbClient.builds.create({
            projectId: project!.projectId,
            branch: "main",
            commitSha: i.toString().repeat(40),
            artifactPath: `builds/${i}/artifact`,
            createdBy: admin.id,
            createdAt: `2024-01-0${i + 1}T00:00:00.000Z`,
          }),
        );
      }

      // Newest first: created[2], created[1], created[0].
      const [firstError, firstPage] = await serverClient.builds.list({ limit: 2 });

      expect(firstError).toBeNull();
      expect(firstPage?.total).toBe(3);
      expect(firstPage?.builds.map((build) => build.id)).toEqual([created[2]!.id, created[1]!.id]);
      expect(firstPage?.nextCursor).not.toBeNull();

      const [secondError, secondPage] = await serverClient.builds.list({
        limit: 2,
        cursor: firstPage!.nextCursor!,
      });

      expect(secondError).toBeNull();
      expect(secondPage?.builds.map((build) => build.id)).toEqual([created[0]!.id]);
      expect(secondPage?.nextCursor).toBeNull();
    });

    test("should not return builds belonging to other organizations", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const [otherOrg] = await db
        .insert(organization)
        .values({
          id: crypto.randomUUID(),
          name: "Other Org",
          slug: crypto.randomUUID(),
          createdAt: new Date(),
        })
        .returning();

      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Org Project",
          gitMainBranch: "main",
          organizationId: otherOrg!.id,
          creatorId: admin.id,
        })
        .returning();

      await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.list();

      expect(error).toBeNull();
      expect(result?.total).toBe(1);
    });
  });

  const seedOtherOrgProject = async (creatorId: string) => {
    const [otherOrg] = await db
      .insert(organization)
      .values({
        id: crypto.randomUUID(),
        name: "Other Org",
        slug: crypto.randomUUID(),
        createdAt: new Date(),
      })
      .returning();

    const [otherProject] = await db
      .insert(projects)
      .values({
        name: "Other Org Project",
        gitMainBranch: "main",
        organizationId: otherOrg!.id,
        creatorId,
      })
      .returning();

    return otherProject!;
  };

  describe("listBranches", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      vi.mocked(headers).mockResolvedValue(new Headers());

      const [error] = await serverClient.builds.listBranches({});

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return branches across every project in the organization when no project is given", async ({
      admin,
    }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });
      await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "develop",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.listBranches({});

      expect(error).toBeNull();
      expect(result?.branches).toEqual(["main", "develop"]);
    });

    test("should only return branches for the given project", async ({ admin }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });
      await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "develop",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.listBranches({
        projectId: projectB!.projectId,
      });

      expect(error).toBeNull();
      expect(result?.branches).toEqual(["develop"]);
    });

    test("should only return branches matching the search term", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });
      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "feature/onboarding",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.listBranches({ search: "feat" });

      expect(error).toBeNull();
      expect(result?.branches).toEqual(["feature/onboarding"]);
    });

    test("should not return branches belonging to another organization", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const otherProject = await seedOtherOrgProject(admin.id);
      await dbClient.builds.create({
        projectId: otherProject.id,
        branch: "leaked",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.listBranches({});

      expect(error).toBeNull();
      expect(result?.branches).toEqual(["main"]);
    });

    test("should return NOT_FOUND for a project belonging to another organization", async ({
      admin,
    }) => {
      const otherProject = await seedOtherOrgProject(admin.id);

      const [error] = await serverClient.builds.listBranches({ projectId: otherProject.id });

      expect(error?.code).toBe("NOT_FOUND");
    });
  });

  describe("listAuthors", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      vi.mocked(headers).mockResolvedValue(new Headers());

      const [error] = await serverClient.builds.listAuthors({});

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return authors across every project in the organization when no project is given", async ({
      admin,
    }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        author: "Jordan Lee",
      });
      await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
        author: "Alex Kim",
      });

      const [error, result] = await serverClient.builds.listAuthors({});

      expect(error).toBeNull();
      expect(result?.authors).toEqual(["Alex Kim", "Jordan Lee"]);
    });

    test("should only return authors for the given project", async ({ admin }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        author: "Jordan Lee",
      });
      await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
        author: "Alex Kim",
      });

      const [error, result] = await serverClient.builds.listAuthors({
        projectId: projectB!.projectId,
      });

      expect(error).toBeNull();
      expect(result?.authors).toEqual(["Alex Kim"]);
    });

    test("should not return authors belonging to another organization", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        author: "Jordan Lee",
      });

      const otherProject = await seedOtherOrgProject(admin.id);
      await dbClient.builds.create({
        projectId: otherProject.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
        author: "Leaked Author",
      });

      const [error, result] = await serverClient.builds.listAuthors({});

      expect(error).toBeNull();
      expect(result?.authors).toEqual(["Jordan Lee"]);
    });

    test("should return NOT_FOUND for a project belonging to another organization", async ({
      admin,
    }) => {
      const otherProject = await seedOtherOrgProject(admin.id);

      const [error] = await serverClient.builds.listAuthors({ projectId: otherProject.id });

      expect(error?.code).toBe("NOT_FOUND");
    });
  });

  describe("listCommitShas", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      vi.mocked(headers).mockResolvedValue(new Headers());

      const [error] = await serverClient.builds.listCommitShas({});

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return commit shas across every project in the organization when no project is given", async ({
      admin,
    }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });
      await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.listCommitShas({});

      expect(error).toBeNull();
      expect(result?.commitShas).toEqual(["b".repeat(40), "a".repeat(40)]);
    });

    test("should only return commit shas for the given project", async ({ admin }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });
      await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.listCommitShas({
        projectId: projectB!.projectId,
      });

      expect(error).toBeNull();
      expect(result?.commitShas).toEqual(["b".repeat(40)]);
    });

    test("should not return commit shas belonging to another organization", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const otherProject = await seedOtherOrgProject(admin.id);
      await dbClient.builds.create({
        projectId: otherProject.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.listCommitShas({});

      expect(error).toBeNull();
      expect(result?.commitShas).toEqual(["a".repeat(40)]);
    });

    test("should return NOT_FOUND for a project belonging to another organization", async ({
      admin,
    }) => {
      const otherProject = await seedOtherOrgProject(admin.id);

      const [error] = await serverClient.builds.listCommitShas({ projectId: otherProject.id });

      expect(error?.code).toBe("NOT_FOUND");
    });
  });

  describe("listStatuses", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      vi.mocked(headers).mockResolvedValue(new Headers());

      const [error] = await serverClient.builds.listStatuses({});

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return statuses across every project in the organization when no project is given", async ({
      admin,
    }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const reviewedBuild = await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });
      await dbClient.builds.updateResult(reviewedBuild!.id, {
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      const [error, result] = await serverClient.builds.listStatuses({});

      expect(error).toBeNull();
      expect(result?.statuses).toEqual(["queued", "needs_review"]);
    });

    test("should only return statuses for the given project", async ({ admin }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await dbClient.builds.create({
        projectId: projectA!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const reviewedBuild = await dbClient.builds.create({
        projectId: projectB!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });
      await dbClient.builds.updateResult(reviewedBuild!.id, {
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      const [error, result] = await serverClient.builds.listStatuses({
        projectId: projectB!.projectId,
      });

      expect(error).toBeNull();
      expect(result?.statuses).toEqual(["needs_review"]);
    });

    test("should not return statuses belonging to another organization", async ({ admin }) => {
      const otherProject = await seedOtherOrgProject(admin.id);
      await dbClient.builds.create({
        projectId: otherProject.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.listStatuses({});

      expect(error).toBeNull();
      expect(result?.statuses).toEqual([]);
    });

    test("should return NOT_FOUND for a project belonging to another organization", async ({
      admin,
    }) => {
      const otherProject = await seedOtherOrgProject(admin.id);

      const [error] = await serverClient.builds.listStatuses({ projectId: otherProject.id });

      expect(error?.code).toBe("NOT_FOUND");
    });
  });

  describe("getOne", () => {
    test("should return NOT_FOUND for a build that does not exist", async ({ admin: _ }) => {
      const [error] = await serverClient.builds.getOne({
        buildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e2",
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should return NOT_FOUND for a build belonging to a different organization", async ({
      admin,
    }) => {
      const [otherOrg] = await db
        .insert(organization)
        .values({
          id: crypto.randomUUID(),
          name: "Other Org",
          slug: crypto.randomUUID(),
          createdAt: new Date(),
        })
        .returning();

      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Org Project",
          gitMainBranch: "main",
          organizationId: otherOrg!.id,
          creatorId: admin.id,
        })
        .returning();

      const build = await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const [error] = await serverClient.builds.getOne({ buildId: build!.id });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns the build's metadata", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.builds.getOne({ buildId: build!.id });

      expect(error).toBeNull();
      expect(result?.build).toMatchObject({
        id: build!.id,
        project: { id: project!.projectId, name: TEST_PROJECT.projectName },
        branch: "main",
        commitSha: "a".repeat(40),
        status: "queued",
        isRebuildable: false,
        isReviewable: false,
        pullRequestNumber: null,
        pullRequestUrl: null,
        baseBuild: null,
        parent: null,
      });
    });

    test("names the main-branch build a branch build was compared against", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const mergeBaseBuild = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        processingStatus: "success",
      });
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "feature/x",
        commitSha: "b".repeat(40),
        baseBuildId: mergeBaseBuild!.id,
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [, result] = await serverClient.builds.getOne({ buildId: build!.id });

      expect(result?.build).toMatchObject({
        baseBuild: { id: mergeBaseBuild!.id, commitSha: "a".repeat(40) },
      });
    });

    test("names the parent build that a stacked build was compared against", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const parent = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "feature/a",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "feature/b",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });
      await dbClient.stackedBuilds.create({
        buildId: build!.id,
        baseBranch: "feature/a",
        baseCommitShas: ["a".repeat(40)],
        status: "resolved",
        parentBuildId: parent!.id,
      });

      const [, result] = await serverClient.builds.getOne({ buildId: build!.id });

      expect(result?.build.parent).toEqual({
        branch: "feature/a",
        branchUrl: null,
        status: "resolved",
        fallbackReason: null,
        build: {
          id: parent!.id,
          branch: "feature/a",
          commitSha: "a".repeat(40),
        },
      });
    });

    test("links the build's pull request on the project's git provider", async ({
      admin,
      githubApp: _githubApp,
    }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      await serverClient.gitIntegrations.upsert({
        projectId: project!.projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "feature/x",
        commitSha: "a".repeat(40),
        pullRequestNumber: 42,
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const [, result] = await serverClient.builds.getOne({ buildId: build!.id });

      expect(result?.build).toMatchObject({
        pullRequestNumber: 42,
        pullRequestUrl: "https://github.com/acme/web/pull/42",
      });
    });

    test("returns the pull request number without a link when the project has no git integration", async ({
      admin,
    }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "feature/x",
        commitSha: "a".repeat(40),
        pullRequestNumber: 42,
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
      });

      const [, result] = await serverClient.builds.getOne({ buildId: build!.id });

      expect(result?.build).toMatchObject({ pullRequestNumber: 42, pullRequestUrl: null });
    });

    test("reports a settled build with stored extract defaults as rebuildable", async ({
      admin,
    }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        processingStatus: "success",
      });
      await dbClient.buildExtractDefaults.create({
        buildId: build!.id,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
        diffThreshold: 0.05,
      });

      const [, result] = await serverClient.builds.getOne({ buildId: build!.id });

      expect(result?.build).toMatchObject({ isRebuildable: true });
    });

    test("reports a settled build as reviewable until a newer build lands on its branch", async ({
      admin,
    }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const build = await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: admin.id,
        processingStatus: "success",
      });

      const [, before] = await serverClient.builds.getOne({ buildId: build!.id });
      expect(before?.build).toMatchObject({ isReviewable: true });

      await dbClient.builds.create({
        projectId: project!.projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
      });

      const [, after] = await serverClient.builds.getOne({ buildId: build!.id });
      expect(after?.build).toMatchObject({ isReviewable: false });
    });

    test("returns the newest build on the branch as the latest build", async ({ admin }) => {
      const [, project] = await serverClient.projects.add(TEST_PROJECT);
      const create = (commitSha: string, branch = "main") =>
        dbClient.builds.create({
          projectId: project!.projectId,
          branch,
          commitSha,
          artifactPath: `builds/${commitSha}/artifact`,
          createdBy: admin.id,
        });

      const build = await create("a".repeat(40));
      const [, before] = await serverClient.builds.getOne({ buildId: build!.id });
      expect(before?.build).toMatchObject({ latestBuildId: null });

      await create("b".repeat(40));
      const latest = await create("c".repeat(40));
      await create("d".repeat(40), "feature");

      const [, after] = await serverClient.builds.getOne({ buildId: build!.id });
      expect(after?.build).toMatchObject({ latestBuildId: latest!.id });
    });
  });

  describe("with a project API key and a named project", () => {
    test("uploads to the key's project when the request names it", async ({ admin: _ }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [error, result] = await serverClient.builds.createBuild({
        projectId,
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error).toBeNull();
      expect(await dbClient.builds.findById(result!.buildId)).toMatchObject({ projectId });
    });

    test("returns FORBIDDEN when the request names another project", async ({ admin: _ }) => {
      const { apiKey } = await createProjectWithApiKey();
      const { projectId: otherProjectId } = await createProjectWithApiKey();
      setApiKeyHeader(apiKey);

      const [error] = await serverClient.builds.createBuild({
        projectId: otherProjectId,
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error?.code).toBe("FORBIDDEN");
    });
  });

  describe("with an organization API key", () => {
    const createOrganizationApiKey = async () => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });
      const [, keyResult] = await serverClient.apiKeys.createOrganizationKey({ name: "ci" });

      return {
        projectAId: projectA!.projectId,
        projectBId: projectB!.projectId,
        apiKey: keyResult!.key,
      };
    };

    test("uploads to whichever project in the organization the request names", async ({
      admin,
    }) => {
      const { projectAId, projectBId, apiKey } = await createOrganizationApiKey();
      setApiKeyHeader(apiKey);

      const [errorA, resultA] = await serverClient.builds.createBuild({
        projectId: projectAId,
        branch: "feature",
        commitSha: "a".repeat(40),
      });
      const [errorB, resultB] = await serverClient.builds.createBuild({
        projectId: projectBId,
        branch: "feature",
        commitSha: "a".repeat(40),
      });

      expect(errorA).toBeNull();
      expect(errorB).toBeNull();
      expect(resultB?.buildUrl).toContain(`/projects/${projectBId}/builds/`);
      expect(await dbClient.builds.findById(resultA!.buildId)).toMatchObject({
        projectId: projectAId,
        createdBy: admin.id,
      });
      expect(await dbClient.builds.findById(resultB!.buildId)).toMatchObject({
        projectId: projectBId,
      });
    });

    test("uploads main-branch builds", async ({ admin: _ }) => {
      const { projectAId, apiKey } = await createOrganizationApiKey();
      setApiKeyHeader(apiKey);

      const [error, result] = await serverClient.builds.createBuild({
        projectId: projectAId,
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error).toBeNull();
      expect(await dbClient.builds.findById(result!.buildId)).toMatchObject({
        projectId: projectAId,
        branch: "main",
      });
    });

    test("returns BAD_REQUEST when the request names no project", async ({ admin: _ }) => {
      const { apiKey } = await createOrganizationApiKey();
      setApiKeyHeader(apiKey);

      const [createError] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });
      const [ancestorError] = await serverClient.builds.findAncestorBuild({
        commitShas: ["a".repeat(40)],
      });

      expect(createError?.code).toBe("BAD_REQUEST");
      expect(createError?.message).toContain("needs a project");
      expect(ancestorError?.code).toBe("BAD_REQUEST");
    });

    test("returns NOT_FOUND for a project in another organization", async ({ admin }) => {
      const { apiKey } = await createOrganizationApiKey();
      const otherProject = await seedOtherOrgProject(admin.id);
      setApiKeyHeader(apiKey);

      const [error] = await serverClient.builds.createBuild({
        projectId: otherProject.id,
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("finds the named project's main build among the given commits", async ({ admin }) => {
      const { projectAId, projectBId, apiKey } = await createOrganizationApiKey();
      const build = await dbClient.builds.create({
        projectId: projectAId,
        branch: "main",
        commitSha: "c".repeat(40),
        processingStatus: "success",
        artifactPath: "builds/seed/artifact",
        createdBy: admin.id,
      });
      setApiKeyHeader(apiKey);

      const [, resultA] = await serverClient.builds.findAncestorBuild({
        projectId: projectAId,
        commitShas: ["c".repeat(40)],
      });
      const [, resultB] = await serverClient.builds.findAncestorBuild({
        projectId: projectBId,
        commitShas: ["c".repeat(40)],
      });

      expect(resultA).toEqual({
        build: { id: build!.id, commitSha: "c".repeat(40) },
        mainBranch: "main",
      });
      expect(resultB).toEqual({ build: null, mainBranch: "main" });
    });

    test("sees the status of builds in any project in its organization", async ({ admin }) => {
      const { projectBId, apiKey } = await createOrganizationApiKey();
      const build = await dbClient.builds.create({
        projectId: projectBId,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/seed/artifact",
        createdBy: admin.id,
      });
      setApiKeyHeader(apiKey);

      const [error, result] = await serverClient.builds.getBuildStatus({ buildId: build!.id });

      expect(error).toBeNull();
      expect(result?.status).toBe("queued");
    });

    test("can't see or confirm builds in another organization", async ({ admin }) => {
      const { apiKey } = await createOrganizationApiKey();
      const otherProject = await seedOtherOrgProject(admin.id);
      const build = await dbClient.builds.create({
        projectId: otherProject.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/seed/artifact",
        createdBy: admin.id,
      });
      setApiKeyHeader(apiKey);

      const [statusError] = await serverClient.builds.getBuildStatus({ buildId: build!.id });
      const [confirmError] = await serverClient.builds.confirmUpload({
        buildId: build!.id,
        targets: [{ id: "story-a", title: "Story", name: "A" }],
        viewports: VIEWPORTS,
      });

      expect(statusError?.code).toBe("FORBIDDEN");
      expect(confirmError?.code).toBe("NOT_FOUND");
    });
  });

  describe("with an API key that has neither a project nor an organization", () => {
    test("returns UNAUTHORIZED", async ({ admin }) => {
      const { key } = await auth.api.createApiKey({
        body: { name: "unscoped", prefix: API_KEY_PREFIX, userId: admin.id, metadata: {} },
      });
      setApiKeyHeader(key);

      const [error] = await serverClient.builds.createBuild({
        branch: "main",
        commitSha: "a".repeat(40),
      });

      expect(error?.code).toBe("UNAUTHORIZED");
    });
  });

  describe("getThroughput", () => {
    test("should return UNAUTHORIZED without a session", async () => {
      const [error] = await serverClient.builds.getThroughput();

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should count builds by status in the hour they were created in", async ({ admin: _ }) => {
      const { projectId } = await createProjectWithApiKey();
      const createdAt = hoursAgo(30);
      const errored = await seedBuildCreatedAt(projectId, createdAt);
      await dbClient.builds.updateProcessingStatus(errored!.id, "error");
      await seedBuildCreatedAt(projectId, createdAt);

      const [error, result] = await serverClient.builds.getThroughput();

      expect(error).toBeNull();
      expect(result?.buckets).toHaveLength(72);
      const bucket = result?.buckets.find(
        ({ startsAt, endsAt }) => startsAt <= createdAt && createdAt < endsAt,
      );
      expect(bucket?.counts).toHaveLength(2);
      expect(bucket?.counts).toEqual(
        expect.arrayContaining([
          { status: "error", count: 1 },
          { status: "queued", count: 1 },
        ]),
      );
    });

    test("should count reviewed builds as needing review", async ({ admin: _ }) => {
      const { projectId } = await createProjectWithApiKey();
      const approved = await seedBuildCreatedAt(projectId, hoursAgo(1));
      const rejected = await seedBuildCreatedAt(projectId, hoursAgo(1));
      await dbClient.builds.updateResult(approved!.id, {
        processingStatus: "success",
        reviewStatus: "approved",
        errorMessage: null,
      });
      await dbClient.builds.updateResult(rejected!.id, {
        processingStatus: "success",
        reviewStatus: "rejected",
        errorMessage: null,
      });

      const [, result] = await serverClient.builds.getThroughput();

      expect(result?.buckets.flatMap(({ counts }) => counts)).toEqual([
        { status: "needs_review", count: 2 },
      ]);
    });

    test("should leave out builds older than three days", async ({ admin: _ }) => {
      const { projectId } = await createProjectWithApiKey();
      await seedBuildCreatedAt(projectId, hoursAgo(4 * 24));

      const [, result] = await serverClient.builds.getThroughput();

      expect(result?.buckets.flatMap(({ counts }) => counts)).toEqual([]);
    });

    test("should leave out other organizations", async ({ admin, organization: other }) => {
      const [project] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: other.id,
          creatorId: admin.id,
        })
        .returning();
      await seedBuildCreatedAt(project!.id, hoursAgo(1));

      const [, result] = await serverClient.builds.getThroughput();

      expect(result?.buckets.flatMap(({ counts }) => counts)).toEqual([]);
    });
  });
});
