import { SignJWT } from "jose";
import { v7 as uuidv7 } from "uuid";
import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import { dbClient } from "@ovr/db/client";

import { issueUploadToken } from "@/lib/auth/uploadTokens";
import { serverClient } from "@/lib/router";
import { describe, expect, test } from "@/lib/testing/fixtures";
import { asBearer } from "@/lib/testing/headers";

vi.mock("next/headers");

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "",
  gitMainBranch: "main",
};

const addProject = async () => {
  const [, added] = await serverClient.projects.add(TEST_PROJECT);
  const [, key] = await serverClient.apiKeys.create({ projectId: added!.projectId, name: "ci" });
  return { projectId: added!.projectId, apiKey: key!.key };
};

const uploadToken = async (overrides: { uploader?: string; organizationId?: string } = {}) => {
  const organization = await dbClient.organizations.getOrganization();
  const { token } = await issueUploadToken({
    organizationId: overrides.organizationId ?? organization!.id,
    uploader: overrides.uploader ?? "test:uploader",
  });
  return token;
};

// A feature branch, since these tokens name no git ref and so can't upload main-branch builds.
// trustedIssuers.integration.test.ts covers main-branch uploads.
const BUILD = { branch: "feature/cards", commitSha: "a".repeat(40) };

describe("upload tokens", () => {
  describe("createBuild", () => {
    test("uploads to the project the request names, with no creator", async ({ admin: _ }) => {
      const projectA = await addProject();
      const projectB = await addProject();
      asBearer(await uploadToken({ uploader: "ci:run-1" }));

      const [errorA, buildA] = await serverClient.builds.createBuild({
        ...BUILD,
        projectId: projectA.projectId,
      });
      const [errorB, buildB] = await serverClient.builds.createBuild({
        ...BUILD,
        projectId: projectB.projectId,
      });

      expect(errorA).toBeNull();
      expect(errorB).toBeNull();
      expect(buildB?.buildUrl).toContain(`/projects/${projectB.projectId}/builds/`);
      expect(await dbClient.builds.findById(buildA!.buildId)).toMatchObject({
        projectId: projectA.projectId,
        createdBy: null,
        uploaderFingerprint: "ci:run-1",
      });
    });

    test("needs a project", async ({ admin: _ }) => {
      asBearer(await uploadToken());

      const [error] = await serverClient.builds.createBuild(BUILD);

      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("can't upload to a project that doesn't exist", async ({ admin: _ }) => {
      asBearer(await uploadToken());

      const [error] = await serverClient.builds.createBuild({ ...BUILD, projectId: uuidv7() });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("can't upload to a project in another organization", async ({ admin: _ }) => {
      const { projectId } = await addProject();
      asBearer(await uploadToken({ organizationId: "another-organization" }));

      const [error] = await serverClient.builds.createBuild({ ...BUILD, projectId });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("rejects an expired token", async ({ admin: _ }) => {
      const { projectId } = await addProject();
      const organization = await dbClient.organizations.getOrganization();
      const { token } = await issueUploadToken({
        organizationId: organization!.id,
        uploader: "ci:run-1",
        ttlSeconds: -60,
      });
      asBearer(token);

      const [error] = await serverClient.builds.createBuild({ ...BUILD, projectId });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("rejects a token signed with another key", async ({ admin: _ }) => {
      const { projectId } = await addProject();
      const organization = await dbClient.organizations.getOrganization();
      const forged = await new SignJWT({ org: organization!.id })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer("ovr")
        .setAudience("ovr:upload")
        .setSubject("ci:run-1")
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode("not-the-real-key-not-the-real-key"));
      asBearer(`ovr_upload_${forged}`);

      const [error] = await serverClient.builds.createBuild({ ...BUILD, projectId });

      expect(error?.code).toBe("UNAUTHORIZED");
    });
  });

  describe("createBuild retries", () => {
    test("the same credential can retry its pending upload", async ({ admin: _ }) => {
      const { projectId } = await addProject();
      const input = { ...BUILD, projectId, buildId: uuidv7() };

      asBearer(await uploadToken({ uploader: "ci:run-1" }));
      await serverClient.builds.createBuild(input);
      // A fresh token for the same credential, as after re-exchanging an expired one.
      asBearer(await uploadToken({ uploader: "ci:run-1" }));
      const [error, retried] = await serverClient.builds.createBuild(input);

      expect(error).toBeNull();
      expect(retried?.buildId).toBe(input.buildId);
    });

    test("another credential can't take over a pending upload", async ({ admin: _ }) => {
      const { projectId } = await addProject();
      const input = { ...BUILD, projectId, buildId: uuidv7() };

      asBearer(await uploadToken({ uploader: "ci:run-1" }));
      await serverClient.builds.createBuild(input);
      asBearer(await uploadToken({ uploader: "ci:run-2" }));
      const [error] = await serverClient.builds.createBuild(input);

      expect(error?.code).toBe("CONFLICT");
    });

    test("the project's API key can't take over a token's pending upload", async ({ admin: _ }) => {
      const { projectId, apiKey } = await addProject();
      const input = { ...BUILD, projectId, buildId: uuidv7() };

      asBearer(await uploadToken());
      await serverClient.builds.createBuild(input);
      asBearer(apiKey);
      const [error] = await serverClient.builds.createBuild(input);

      expect(error?.code).toBe("CONFLICT");
    });
  });

  describe("other upload endpoints", () => {
    test("checks the status of a build in any project", async ({ admin: _ }) => {
      const { projectId } = await addProject();
      asBearer(await uploadToken());
      const [, created] = await serverClient.builds.createBuild({ ...BUILD, projectId });

      const [error, status] = await serverClient.builds.getBuildStatus({
        buildId: created!.buildId,
      });

      expect(error).toBeNull();
      expect(status?.status).toBe("queued");
    });

    test("finds the ancestor build in the project the request names", async ({ admin }) => {
      const { projectId } = await addProject();
      await dbClient.builds.create({
        projectId,
        branch: "main",
        commitSha: "c".repeat(40),
        processingStatus: "success",
        artifactPath: "builds/seed/artifact",
        createdBy: admin.id,
      });
      asBearer(await uploadToken());

      const [error, result] = await serverClient.builds.findAncestorBuild({
        projectId,
        commitShas: ["c".repeat(40)],
      });

      expect(error).toBeNull();
      expect(result?.build?.commitSha).toBe("c".repeat(40));
    });

    test("finalizes a commit in its organization", async ({ admin: _ }) => {
      const organization = await dbClient.organizations.getOrganization();
      asBearer(await uploadToken());

      const [error, result] = await serverClient.builds.finalizeCommit({
        commitSha: BUILD.commitSha,
      });

      expect(error).toBeNull();
      expect(result).toEqual({ buildCount: 0 });
      expect(
        await dbClient.commitFinalizations.find({
          organizationId: organization!.id,
          commitSha: BUILD.commitSha,
        }),
      ).toBeDefined();
    });

    test("can't use the read endpoints", async ({ admin: _ }) => {
      asBearer(await uploadToken());

      const [error] = await serverClient.builds.list({});

      expect(error?.code).toBe("UNAUTHORIZED");
    });
  });
});

describe("API keys naming a project", () => {
  test("can name their own project", async ({ admin: _ }) => {
    const { projectId, apiKey } = await addProject();
    asBearer(apiKey);

    const [error] = await serverClient.builds.createBuild({ ...BUILD, projectId });

    expect(error).toBeNull();
  });

  test("can't name another project", async ({ admin: _ }) => {
    const { apiKey } = await addProject();
    const other = await addProject();
    asBearer(apiKey);

    const [createError] = await serverClient.builds.createBuild({
      ...BUILD,
      projectId: other.projectId,
    });
    const [ancestorError] = await serverClient.builds.findAncestorBuild({
      projectId: other.projectId,
      commitShas: ["a".repeat(40)],
    });

    expect(createError?.code).toBe("FORBIDDEN");
    expect(ancestorError?.code).toBe("FORBIDDEN");
  });
});
