import { vi } from "vitest";

import { auth } from "@/lib/auth/auth";
import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

describe("apiKeys", () => {
  describe("create", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.apiKeys.create({ name: "my key" });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.apiKeys.create({ name: "my key" });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return the api key when created by an admin", async ({ admin: _ }) => {
      const [error, result] = await serverClient.apiKeys.create({ name: "my key" });
      expect(error).toBeNull();
      expect(result?.key).toMatch(/^ovr_api_key_/);
    });

    test("should grant the created key permission to write builds", async ({ admin: _ }) => {
      const [, result] = await serverClient.apiKeys.create({ name: "my key" });

      const verified = await auth.api.verifyApiKey({
        body: { key: result!.key, permissions: { builds: ["write"] } },
      });
      expect(verified.valid).toBe(true);
    });

    test("should withhold permissions the created key was not granted", async ({ admin: _ }) => {
      const [, result] = await serverClient.apiKeys.create({ name: "my key" });

      const verified = await auth.api.verifyApiKey({
        body: { key: result!.key, permissions: { reviews: ["write"] } },
      });
      expect(verified.valid).toBe(false);
    });
  });

  describe("list", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.apiKeys.list({});
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.apiKeys.list({});
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return an empty list when there are no keys", async ({ admin: _ }) => {
      const [error, result] = await serverClient.apiKeys.list({});
      expect(error).toBeNull();
      expect(result?.apiKeys).toHaveLength(0);
      expect(result?.total).toBe(0);
    });

    test("should return the organization's api keys", async ({ admin }) => {
      await serverClient.apiKeys.create({ name: "key one" });
      await serverClient.apiKeys.create({ name: "key two" });

      const [error, result] = await serverClient.apiKeys.list({});
      expect(error).toBeNull();
      expect(result?.total).toBe(2);
      expect(result?.apiKeys.map((key) => key.name).sort()).toEqual(["key one", "key two"]);
      expect(result?.apiKeys[0]).toMatchObject({ ownerName: admin.name });
    });

    test("should not return personal access tokens", async ({ admin: _ }) => {
      await serverClient.apiKeys.create({ name: "ci" });
      await serverClient.accessTokens.create({ name: "cursor" });

      const [, result] = await serverClient.apiKeys.list({});
      expect(result?.apiKeys.map((key) => key.name)).toEqual(["ci"]);
    });

    test("should respect the limit and offset params", async ({ admin: _ }) => {
      await serverClient.apiKeys.create({ name: "key one" });
      await serverClient.apiKeys.create({ name: "key two" });
      await serverClient.apiKeys.create({ name: "key three" });

      const [error, result] = await serverClient.apiKeys.list({ limit: 2, offset: 1 });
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

    test("should delete the api key when revoked by an admin", async ({ admin: _ }) => {
      await serverClient.apiKeys.create({ name: "revoke test key" });
      const [, beforeList] = await serverClient.apiKeys.list({});
      expect(beforeList?.apiKeys).toEqual([expect.objectContaining({ name: "revoke test key" })]);

      const [error] = await serverClient.apiKeys.revoke({ keyId: beforeList!.apiKeys[0]!.id });
      expect(error).toBeNull();

      const [, afterList] = await serverClient.apiKeys.list({});
      expect(afterList?.apiKeys).toHaveLength(0);
    });
  });
});
