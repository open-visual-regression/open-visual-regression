import { vi } from "vitest";

import { availableAuthTypes, verifyIntegration } from "../auth";
import { describe, expect, test } from "./fixtures";

const appIntegration = {
  provider: "github" as const,
  repoIdentifier: "acme/web",
  authType: "github_app" as const,
};

describe("auth", () => {
  test("explains when an integration's auth type is no longer supported", async () => {
    await expect(verifyIntegration({ ...appIntegration, authType: "token" })).resolves.toEqual({
      ok: false,
      httpStatus: null,
      error: "token authentication is not supported for github",
    });
  });

  test("verifies an App integration installed with permission to write statuses and checks", async ({
    github: _,
  }) => {
    await expect(verifyIntegration(appIntegration)).resolves.toEqual({
      ok: true,
      httpStatus: 200,
      error: null,
    });
  });

  test("explains when the App can only read statuses", async ({ github }) => {
    github.permissions = { statuses: "read", checks: "write", metadata: "read" };

    const result = await verifyIntegration(appIntegration);

    expect(result.ok).toBe(false);
    expect(result.error).toBe(
      'the GitHub App is missing permissions on acme/web; give it "Commit statuses: Read and write" and approve the change on the installation',
    );
  });

  test("explains when the App hasn't been granted checks", async ({ github }) => {
    github.permissions = { statuses: "write", metadata: "read" };

    const result = await verifyIntegration(appIntegration);

    expect(result.ok).toBe(false);
    expect(result.error).toBe(
      'the GitHub App is missing permissions on acme/web; give it "Checks: Read and write" and approve the change on the installation',
    );
  });

  test("names every missing permission at once", async ({ github }) => {
    github.permissions = { metadata: "read" };

    const result = await verifyIntegration(appIntegration);

    expect(result.error).toMatch(/"Commit statuses: Read and write" and "Checks: Read and write"/);
  });

  test("explains when the App is not installed on the repo", async ({ github }) => {
    github.installedOn = "someone-else";

    await expect(verifyIntegration(appIntegration)).resolves.toEqual({
      ok: false,
      httpStatus: 404,
      error: "the GitHub App is not installed on acme/web",
    });
  });

  test("explains when the deployment has no App", async () => {
    const result = await verifyIntegration(appIntegration);

    expect(result).toMatchObject({ ok: false, httpStatus: null });
    expect(result.error).toMatch(/set OVR_GITHUB_APP_ID and OVR_GITHUB_APP_PRIVATE_KEY_FILE/);
  });

  test("explains when the deployment's App is half configured", async () => {
    vi.stubEnv("OVR_GITHUB_APP_ID", "1234");

    const result = await verifyIntegration(appIntegration);

    expect(result.error).toMatch(
      /OVR_GITHUB_APP_ID is set but OVR_GITHUB_APP_PRIVATE_KEY_FILE is not/,
    );
  });

  test("offers no auth when the deployment has no App", () => {
    expect(availableAuthTypes()).toEqual({ github: [] });
  });

  test("offers App auth for github once the deployment has an App", ({ githubApp: _ }) => {
    expect(availableAuthTypes()).toEqual({ github: ["github_app"] });
  });
});
