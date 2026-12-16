import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const FAKE_PROJECT_ID = "01900000-0000-7000-8000-000000000000";

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "A test project",
  gitMainBranch: "main",
};

describe("gitIntegrations", () => {
  describe("get", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.gitIntegrations.get({ projectId: FAKE_PROJECT_ID });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.gitIntegrations.get({ projectId: FAKE_PROJECT_ID });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return NOT_FOUND when the project does not exist", async ({ admin: _ }) => {
      const [error] = await serverClient.gitIntegrations.get({ projectId: FAKE_PROJECT_ID });
      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should return null when no integration is configured", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error, result] = await serverClient.gitIntegrations.get({ projectId });
      expect(error).toBeNull();
      expect(result?.integration).toBeNull();
    });

    test("should offer no auth when the deployment has no GitHub App", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);

      const [, result] = await serverClient.gitIntegrations.get({
        projectId: addResult!.projectId,
      });
      expect(result?.availableAuthTypes).toEqual({ github: [] });
    });

    test("should offer GitHub App auth once the deployment has an App", async ({
      admin: _admin,
      githubApp: _githubApp,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);

      const [, result] = await serverClient.gitIntegrations.get({
        projectId: addResult!.projectId,
      });
      expect(result?.availableAuthTypes).toEqual({ github: ["github_app"] });
    });
  });

  describe("upsert", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.gitIntegrations.upsert({
        projectId: FAKE_PROJECT_ID,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.gitIntegrations.upsert({
        projectId: FAKE_PROJECT_ID,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should save an App integration", async ({ admin: _admin, githubApp: _githubApp }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error, result] = await serverClient.gitIntegrations.upsert({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });
      expect(error).toBeNull();
      expect(result).toEqual({
        provider: "github",
        repoIdentifier: "acme/web",
        checkContext: "Open Visual Regression / Test Project",
        statusChecksEnabled: true,
        authType: "github_app",
      });

      const [, getResult] = await serverClient.gitIntegrations.get({ projectId });
      expect(getResult?.integration).toEqual(result);
    });

    test("should give distinct projects distinct check contexts", async ({
      admin: _admin,
      githubApp: _githubApp,
    }) => {
      const [, firstProject] = await serverClient.projects.add(TEST_PROJECT);
      const [, secondProject] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Other Project",
      });

      const [, firstResult] = await serverClient.gitIntegrations.upsert({
        projectId: firstProject!.projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });
      const [, secondResult] = await serverClient.gitIntegrations.upsert({
        projectId: secondProject!.projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });

      expect(firstResult?.checkContext).not.toBe(secondResult?.checkContext);
    });

    test("should replace an existing integration for the project", async ({
      admin: _admin,
      githubApp: _githubApp,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      await serverClient.gitIntegrations.upsert({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });
      await serverClient.gitIntegrations.upsert({
        projectId,
        provider: "github",
        repoIdentifier: "acme/other",
        authType: "github_app",
      });

      const [, result] = await serverClient.gitIntegrations.get({ projectId });
      expect(result?.integration).toMatchObject({
        provider: "github",
        repoIdentifier: "acme/other",
      });
    });

    test("should reject App auth when the deployment has no App", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);

      const [error] = await serverClient.gitIntegrations.upsert({
        projectId: addResult!.projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });
      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should reject token auth, which no longer exists", async ({
      admin: _admin,
      githubApp: _githubApp,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);

      // @ts-expect-error token auth was removed from the contract
      const [error] = await serverClient.gitIntegrations.upsert({
        projectId: addResult!.projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "token",
      });
      expect(error?.code).toBe("BAD_REQUEST");
    });
  });

  describe("setStatusChecks", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.gitIntegrations.setStatusChecks({
        projectId: FAKE_PROJECT_ID,
        enabled: false,
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.gitIntegrations.setStatusChecks({
        projectId: FAKE_PROJECT_ID,
        enabled: false,
      });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return BAD_REQUEST when no integration is configured", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);

      const [error] = await serverClient.gitIntegrations.setStatusChecks({
        projectId: addResult!.projectId,
        enabled: false,
      });
      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should toggle status checks for the project", async ({
      admin: _admin,
      githubApp: _githubApp,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      await serverClient.gitIntegrations.upsert({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });

      const [error, disabled] = await serverClient.gitIntegrations.setStatusChecks({
        projectId,
        enabled: false,
      });
      expect(error).toBeNull();
      expect(disabled?.statusChecksEnabled).toBe(false);

      const [, result] = await serverClient.gitIntegrations.get({ projectId });
      expect(result?.integration).toMatchObject({
        repoIdentifier: "acme/web",
        statusChecksEnabled: false,
      });
    });
  });

  describe("remove", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.gitIntegrations.remove({ projectId: FAKE_PROJECT_ID });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.gitIntegrations.remove({ projectId: FAKE_PROJECT_ID });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should delete the integration for the project", async ({
      admin: _admin,
      githubApp: _githubApp,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      await serverClient.gitIntegrations.upsert({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });

      const [error] = await serverClient.gitIntegrations.remove({ projectId });
      expect(error).toBeNull();

      const [, result] = await serverClient.gitIntegrations.get({ projectId });
      expect(result?.integration).toBeNull();
    });
  });

  describe("testConnection", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.gitIntegrations.testConnection({
        projectId: FAKE_PROJECT_ID,
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.gitIntegrations.testConnection({
        projectId: FAKE_PROJECT_ID,
      });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return BAD_REQUEST when no integration is configured", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error] = await serverClient.gitIntegrations.testConnection({ projectId });
      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should explain when an App integration's deployment has no App", async ({
      admin: _admin,
      githubApp: _githubApp,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      await serverClient.gitIntegrations.upsert({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
        authType: "github_app",
      });
      vi.unstubAllEnvs();

      const [error, result] = await serverClient.gitIntegrations.testConnection({ projectId });
      expect(error).toBeNull();
      expect(result).toMatchObject({ ok: false, httpStatus: null });
      expect(result?.error).toMatch(/OVR_GITHUB_APP_ID/);
    });
  });
});
