import { headers } from "next/headers";
import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import { dbClient } from "@ovr/db/client";

import { serverClient } from "@/lib/router";
import { describe, expect, test } from "@/lib/testing/fixtures";
import { uploadStorybookArtifact } from "@/lib/testing/storybookArtifact";
import { getLoginPath } from "@/lib/utils/redirects";

import { GET } from "../route";

vi.mock("next/headers");

const NONEXISTENT_PROJECT_ID = "019edfc7-e040-7492-86b2-ccfdc00cf6e2";

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "A test project",
  gitMainBranch: "main",
};

const buildRequest = async (path: string, init: HeadersInit = {}) => {
  const requestHeaders = new Headers(await headers());
  new Headers(init).forEach((value, key) => requestHeaders.set(key, value));

  return GET(new Request(`http://localhost/api/baseline/${path}`, { headers: requestHeaders }));
};

const createProjectWithBaseline = async (createdBy: string) => {
  const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
  const projectId = addResult!.projectId;
  const build = await dbClient.builds.create({
    projectId,
    branch: TEST_PROJECT.gitMainBranch,
    commitSha: "a".repeat(40),
    processingStatus: "success",
    artifactPath: `test/${crypto.randomUUID()}.tar.gz`,
    createdBy,
  });

  return { projectId, buildId: build!.id, artifactPath: build!.artifactPath };
};

describe("GET /api/baseline/[...path]", () => {
  test.each(["", "/storybook/index.html?path=/story/ui-button--primary"])(
    "should redirect to login and back when there is no session for %j",
    async (suffix) => {
      const response = await buildRequest(`${NONEXISTENT_PROJECT_ID}${suffix}`);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(
        getLoginPath(`/api/baseline/${NONEXISTENT_PROJECT_ID}${suffix}`),
      );
    },
  );

  test("should return 404 when the project does not exist", async ({ admin: _ }) => {
    const response = await buildRequest(NONEXISTENT_PROJECT_ID);

    expect(response.status).toBe(404);
  });

  test("should return 404 when the project has no baseline build", async ({ admin: _ }) => {
    const [, addResult] = await serverClient.projects.add(TEST_PROJECT);

    const response = await buildRequest(`${addResult!.projectId}/storybook/index.html`);

    expect(response.status).toBe(404);
  });

  test("should redirect to the baseline build", async ({ admin }) => {
    const { projectId, buildId } = await createProjectWithBaseline(admin.id);

    const response = await buildRequest(projectId);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(`/projects/${projectId}/builds/${buildId}`);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  test.each(["", "?path=/story/ui-button--primary&args=label:Hi"])(
    "should redirect the bare storybook link to its index.html for %j",
    async (search) => {
      const response = await buildRequest(`${NONEXISTENT_PROJECT_ID}/storybook${search}`);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(
        `/api/baseline/${NONEXISTENT_PROJECT_ID}/storybook/index.html${search}`,
      );
    },
  );

  test("should serve the baseline build's storybook without redirecting", async ({ admin }) => {
    const { projectId, buildId, artifactPath } = await createProjectWithBaseline(admin.id);
    const html = "<html><body>storybook</body></html>";
    await uploadStorybookArtifact(artifactPath, { "index.html": html });

    const response = await buildRequest(
      `${projectId}/storybook/index.html?path=/story/ui-button--primary`,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html");
    expect(response.headers.get("cache-control")).toBe("private, no-cache");
    expect(response.headers.get("etag")).toBe(`"${buildId}"`);
    expect(await response.text()).toBe(html);
  });

  test("should serve the baseline build's nested assets", async ({ admin }) => {
    const { projectId, artifactPath } = await createProjectWithBaseline(admin.id);
    const js = "console.log('hi')";
    await uploadStorybookArtifact(artifactPath, {
      "index.html": "<html></html>",
      "runtime.js": js,
    });

    const response = await buildRequest(`${projectId}/storybook/runtime.js`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/javascript");
    expect(await response.text()).toBe(js);
  });

  test("should return 304 while the baseline build is unchanged", async ({ admin }) => {
    const { projectId, buildId, artifactPath } = await createProjectWithBaseline(admin.id);
    await uploadStorybookArtifact(artifactPath, { "index.html": "<html></html>" });

    const response = await buildRequest(`${projectId}/storybook/index.html`, {
      "if-none-match": `"${buildId}"`,
    });

    expect(response.status).toBe(304);
    expect(response.headers.get("etag")).toBe(`"${buildId}"`);
  });

  test("should serve the new baseline once the baseline moves", async ({ admin }) => {
    const { projectId, buildId, artifactPath } = await createProjectWithBaseline(admin.id);
    await uploadStorybookArtifact(artifactPath, { "index.html": "<html>old</html>" });
    const newBuild = await dbClient.builds.create({
      projectId,
      branch: TEST_PROJECT.gitMainBranch,
      commitSha: "b".repeat(40),
      processingStatus: "success",
      artifactPath: `test/${crypto.randomUUID()}.tar.gz`,
      createdBy: admin.id,
    });
    await uploadStorybookArtifact(newBuild!.artifactPath, { "index.html": "<html>new</html>" });

    const response = await buildRequest(`${projectId}/storybook/index.html`, {
      "if-none-match": `"${buildId}"`,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBe(`"${newBuild!.id}"`);
    expect(await response.text()).toBe("<html>new</html>");
  });

  test("should not escape the bundle via encoded traversal segments", async ({ admin }) => {
    const { projectId, artifactPath } = await createProjectWithBaseline(admin.id);
    await uploadStorybookArtifact(artifactPath, { "index.html": "<html></html>" });

    const response = await buildRequest(`${projectId}/storybook/%2e%2e/%2e%2e/etc/passwd`);

    expect(response.status).not.toBe(200);
  });
});
