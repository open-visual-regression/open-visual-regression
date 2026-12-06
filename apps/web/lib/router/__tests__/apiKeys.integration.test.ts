import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";

import { auth } from "@/lib/auth/auth";
import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const FAKE_PROJECT_ID = "01900000-0000-7000-8000-000000000000";

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "A test project",
  gitMainBranch: "main",
};

describe("apiKeys", () => {
  describe("create", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.apiKeys.create({
        projectId: FAKE_PROJECT_ID,
        name: "my key",
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.apiKeys.create({
        projectId: FAKE_PROJECT_ID,
        name: "my key",
      });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return BAD_REQUEST when the project does not exist", async ({ admin: _ }) => {
      const [error] = await serverClient.apiKeys.create({
        projectId: FAKE_PROJECT_ID,
        name: "my key",
      });
      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should return the api key when created by an admin", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error, result] = await serverClient.apiKeys.create({ projectId, name: "my key" });
      expect(error).toBeNull();
      expect(result?.key).toMatch(/^ovr_api_key_/);
    });

    test("should grant the created key permission to write builds", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [, result] = await serverClient.apiKeys.create({ projectId, name: "my key" });

      const verified = await auth.api.verifyApiKey({
        body: { key: result!.key, permissions: { builds: ["write"] } },
      });
      expect(verified.valid).toBe(true);
    });

    test("should withhold permissions the created key was not granted", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [, result] = await serverClient.apiKeys.create({ projectId, name: "my key" });

      const verified = await auth.api.verifyApiKey({
        body: { key: result!.key, permissions: { reviews: ["write"] } },
      });
      expect(verified.valid).toBe(false);
    });
  });

  describe("list", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.apiKeys.list({ projectId: FAKE_PROJECT_ID });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.apiKeys.list({ projectId: FAKE_PROJECT_ID });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return BAD_REQUEST when the project does not exist", async ({ admin: _ }) => {
      const [error] = await serverClient.apiKeys.list({ projectId: FAKE_PROJECT_ID });
      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should return an empty list when the project has no keys", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error, result] = await serverClient.apiKeys.list({ projectId });
      expect(error).toBeNull();
      expect(result?.apiKeys).toHaveLength(0);
      expect(result?.total).toBe(0);
    });

    test("should return the api keys for the project", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      await serverClient.apiKeys.create({ projectId, name: "key one" });
      await serverClient.apiKeys.create({ projectId, name: "key two" });

      const [error, result] = await serverClient.apiKeys.list({ projectId });
      expect(error).toBeNull();
      expect(result?.apiKeys).toHaveLength(2);
      expect(result?.total).toBe(2);
      expect(result?.apiKeys[0]).toMatchObject({ ownerName: admin.name });
    });

    test("should respect the limit and offset params", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      await serverClient.apiKeys.create({ projectId, name: "key one" });
      await serverClient.apiKeys.create({ projectId, name: "key two" });
      await serverClient.apiKeys.create({ projectId, name: "key three" });

      const [error, result] = await serverClient.apiKeys.list({ projectId, limit: 2, offset: 1 });
      expect(error).toBeNull();
      expect(result?.apiKeys).toHaveLength(2);
      expect(result?.total).toBe(3);
    });

    test("should only return keys belonging to the given project", async ({ admin: _ }) => {
      const [, projectA] = await serverClient.projects.add(TEST_PROJECT);
      const [, projectB] = await serverClient.projects.add({
        ...TEST_PROJECT,
        projectName: "Project B",
      });

      await serverClient.apiKeys.create({ projectId: projectA!.projectId, name: "key for A" });
      await serverClient.apiKeys.create({ projectId: projectB!.projectId, name: "key for B" });

      const [error, result] = await serverClient.apiKeys.list({ projectId: projectA!.projectId });
      expect(error).toBeNull();
      expect(result?.apiKeys).toHaveLength(1);
      expect(result?.apiKeys[0]).toMatchObject({ name: "key for A" });
    });
  });

  describe("createOrganizationKey", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.apiKeys.createOrganizationKey({ name: "my key" });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.apiKeys.createOrganizationKey({ name: "my key" });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return a key that can write builds", async ({ admin: _ }) => {
      const [error, result] = await serverClient.apiKeys.createOrganizationKey({
        name: "my key",
      });
      expect(error).toBeNull();
      expect(result?.key).toMatch(/^ovr_api_key_/);

      const verified = await auth.api.verifyApiKey({
        body: { key: result!.key, permissions: { builds: ["write"] } },
      });
      expect(verified.valid).toBe(true);
    });
  });

  describe("listOrganizationKeys", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.apiKeys.listOrganizationKeys({});
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.apiKeys.listOrganizationKeys({});
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return organization keys and not project keys", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      await serverClient.apiKeys.create({ projectId, name: "project key" });
      await serverClient.apiKeys.createOrganizationKey({ name: "org key one" });
      await serverClient.apiKeys.createOrganizationKey({ name: "org key two" });

      const [error, result] = await serverClient.apiKeys.listOrganizationKeys({});
      expect(error).toBeNull();
      expect(result?.total).toBe(2);
      expect(result?.apiKeys.map((key) => key.name).sort()).toEqual(["org key one", "org key two"]);
      expect(result?.apiKeys[0]).toMatchObject({ ownerName: admin.name });

      const [, projectKeys] = await serverClient.apiKeys.list({ projectId });
      expect(projectKeys?.apiKeys.map((key) => key.name)).toEqual(["project key"]);
    });

    test("should respect the limit and offset params", async ({ admin: _ }) => {
      await serverClient.apiKeys.createOrganizationKey({ name: "key one" });
      await serverClient.apiKeys.createOrganizationKey({ name: "key two" });
      await serverClient.apiKeys.createOrganizationKey({ name: "key three" });

      const [error, result] = await serverClient.apiKeys.listOrganizationKeys({
        limit: 2,
        offset: 1,
      });
      expect(error).toBeNull();
      expect(result?.apiKeys).toHaveLength(2);
      expect(result?.total).toBe(3);
    });
  });

  describe("revoke", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.apiKeys.revoke({ keyId: "fake-id" });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.apiKeys.revoke({ keyId: "fake-id" });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should delete the api key from the database when revoked by an admin", async ({
      admin: _,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      await serverClient.apiKeys.create({ projectId, name: "revoke test key" });
      const [, beforeList] = await serverClient.apiKeys.list({ projectId });
      expect(beforeList?.apiKeys).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: "revoke test key" })]),
      );

      const [key] = beforeList!.apiKeys;
      const [error] = await serverClient.apiKeys.revoke({ keyId: key!.id });
      expect(error).toBeNull();

      const [, afterList] = await serverClient.apiKeys.list({ projectId });
      expect(afterList?.apiKeys).toHaveLength(0);
    });

    test("should revoke an organization key", async ({ admin: _ }) => {
      await serverClient.apiKeys.createOrganizationKey({ name: "org key" });
      const [, beforeList] = await serverClient.apiKeys.listOrganizationKeys({});

      const [error] = await serverClient.apiKeys.revoke({ keyId: beforeList!.apiKeys[0]!.id });
      expect(error).toBeNull();

      const [, afterList] = await serverClient.apiKeys.listOrganizationKeys({});
      expect(afterList?.apiKeys).toHaveLength(0);
    });
  });
});
