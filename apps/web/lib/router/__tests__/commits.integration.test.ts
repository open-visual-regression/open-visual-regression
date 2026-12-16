import { headers } from "next/headers";
import { v7 as uuidv7 } from "uuid";
import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { gitIntegrations } from "@ovr/db/schema";
import { QueueUnavailableError } from "@ovr/queue";
import { enqueuePublishCommitStatus } from "@ovr/queue/producer";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");
vi.mock("@ovr/queue/producer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ovr/queue/producer")>();
  return {
    ...actual,
    enqueuePublishCommitStatus: vi.fn<typeof actual.enqueuePublishCommitStatus>(
      actual.enqueuePublishCommitStatus,
    ),
  };
});

const setApiKeyHeader = (key?: string) => {
  vi.mocked(headers).mockResolvedValue(new Headers(key ? { authorization: `Bearer ${key}` } : {}));
};

const createProjectWithApiKey = async ({ combinedStatusCheck = true } = {}) => {
  const [, addResult] = await serverClient.projects.add({
    projectName: "Test Project",
    projectDescription: "A test project",
    gitMainBranch: "main",
  });
  const projectId = addResult!.projectId;
  await dbClient.projects.updateProject(projectId, { combinedStatusCheck });

  const [, keyResult] = await serverClient.apiKeys.createOrganizationKey({ name: "ci" });

  return { projectId, apiKey: keyResult!.key };
};

const createProjectWithProjectKey = async () => {
  const [, addResult] = await serverClient.projects.add({
    projectName: "Test Project",
    projectDescription: "A test project",
    gitMainBranch: "main",
  });
  const projectId = addResult!.projectId;

  const [, keyResult] = await serverClient.apiKeys.create({ projectId, name: "ci" });

  return { projectId, apiKey: keyResult!.key };
};

describe("commits", () => {
  describe("finalize", () => {
    const COMMIT_SHA = "f".repeat(40);

    const seedBuild = async (projectId: string, createdBy: string, commitSha = COMMIT_SHA) => {
      const project = await dbClient.projects.findById(projectId);
      return dbClient.builds.create({
        projectId,
        branch: "feature/cards",
        commitSha,
        artifactPath: `builds/${uuidv7()}/artifact`,
        createdBy,
        combinedStatusCheck: project!.combinedStatusCheck,
      });
    };

    const findFinalization = async () => {
      const org = await dbClient.organizations.getOrganization();
      return dbClient.commitFinalizations.find({
        organizationId: org!.id,
        commitSha: COMMIT_SHA,
      });
    };

    test("should return UNAUTHORIZED without a key", async () => {
      setApiKeyHeader();

      const [error] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should finalize a commit with a build on it and publish its status", async ({
      admin,
    }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();
      await db.insert(gitIntegrations).values({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        encryptedToken: "encrypted",
      });
      await seedBuild(projectId, admin.id);
      setApiKeyHeader(apiKey);

      const [error, result] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(error).toBeNull();
      expect(result).toEqual({ buildCount: 1, repositoryCount: 1 });
      expect(await findFinalization()).toBeDefined();
      expect(enqueuePublishCommitStatus).toHaveBeenCalledWith({
        organizationId: (await dbClient.organizations.getOrganization())!.id,
        commitSha: COMMIT_SHA,
      });
    });

    test("should count builds from projects without a git integration", async ({ admin }) => {
      const connected = await createProjectWithApiKey();
      const unconnected = await createProjectWithApiKey();
      await db.insert(gitIntegrations).values({
        projectId: connected.projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        encryptedToken: "encrypted",
      });
      await seedBuild(connected.projectId, admin.id);
      await seedBuild(unconnected.projectId, admin.id);
      setApiKeyHeader(unconnected.apiKey);

      const [, result] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(result).toEqual({ buildCount: 2, repositoryCount: 1 });
    });

    test("should count a repository once however many projects post to it", async ({ admin }) => {
      const web = await createProjectWithApiKey();
      const docs = await createProjectWithApiKey();
      const site = await createProjectWithApiKey();
      await db.insert(gitIntegrations).values(
        [
          { projectId: web.projectId, repoIdentifier: "acme/monorepo" },
          { projectId: docs.projectId, repoIdentifier: "acme/monorepo" },
          { projectId: site.projectId, repoIdentifier: "acme/site" },
        ].map((values) => ({
          ...values,
          provider: "github" as const,
          encryptedToken: "encrypted",
        })),
      );
      await seedBuild(web.projectId, admin.id);
      await seedBuild(docs.projectId, admin.id);
      await seedBuild(site.projectId, admin.id);
      setApiKeyHeader(web.apiKey);

      const [, result] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(result).toEqual({ buildCount: 3, repositoryCount: 2 });
    });

    test("should not count the repository of a project with status checks disabled", async ({
      admin,
    }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();
      await db.insert(gitIntegrations).values({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        encryptedToken: "encrypted",
        statusChecksEnabled: false,
      });
      await seedBuild(projectId, admin.id);
      setApiKeyHeader(apiKey);

      const [, result] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(result).toEqual({ buildCount: 1, repositoryCount: 0 });
    });

    test("should not count builds from projects that post their own status", async ({ admin }) => {
      const combined = await createProjectWithApiKey();
      const separate = await createProjectWithApiKey({ combinedStatusCheck: false });
      await db.insert(gitIntegrations).values({
        projectId: combined.projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        encryptedToken: "encrypted",
      });
      await seedBuild(combined.projectId, admin.id);
      await seedBuild(separate.projectId, admin.id);
      setApiKeyHeader(combined.apiKey);

      const [, result] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(result).toEqual({ buildCount: 1, repositoryCount: 1 });
    });

    test("should count no repositories when no project is connected to one", async ({ admin }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();
      await seedBuild(projectId, admin.id);
      setApiKeyHeader(apiKey);

      const [, result] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(result).toEqual({ buildCount: 1, repositoryCount: 0 });
    });

    test("should accept finalizing the same commit again", async ({ admin }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();
      await seedBuild(projectId, admin.id);
      setApiKeyHeader(apiKey);

      await serverClient.commits.finalize({ commitSha: COMMIT_SHA });
      const [error] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(error).toBeNull();
    });

    test("should return NOT_FOUND when the key's project has no build on the commit", async ({
      admin,
    }) => {
      const projectA = await createProjectWithProjectKey();
      const projectB = await createProjectWithProjectKey();
      await seedBuild(projectA.projectId, admin.id);
      await seedBuild(projectB.projectId, admin.id, "e".repeat(40));
      setApiKeyHeader(projectB.apiKey);

      const [error] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(error?.code).toBe("NOT_FOUND");
      expect(await findFinalization()).toBeUndefined();
    });

    test("should let an organization key finalize a commit with no build", async ({ admin: _ }) => {
      const [, keyResult] = await serverClient.apiKeys.createOrganizationKey({ name: "ci" });
      setApiKeyHeader(keyResult!.key);

      const [error, result] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(error).toBeNull();
      expect(result).toEqual({ buildCount: 0, repositoryCount: 0 });
      expect(await findFinalization()).toBeDefined();
    });

    test("should return SERVICE_UNAVAILABLE when the queue is down", async ({ admin }) => {
      const { projectId, apiKey } = await createProjectWithApiKey();
      await seedBuild(projectId, admin.id);
      setApiKeyHeader(apiKey);
      vi.mocked(enqueuePublishCommitStatus).mockRejectedValueOnce(new QueueUnavailableError());

      const [error] = await serverClient.commits.finalize({ commitSha: COMMIT_SHA });

      expect(error?.code).toBe("SERVICE_UNAVAILABLE");
    });
  });
});
