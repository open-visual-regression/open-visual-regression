import { headers } from "next/headers";
import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { organization, projects } from "@ovr/db/schema";
import { storage } from "@ovr/storage";

import { serverClient } from "@/lib/router";
import { describe, expect, test } from "@/lib/testing/fixtures";

import { GET } from "../route";

vi.mock("next/headers");

const NONEXISTENT_SNAPSHOT_ID = "019edfc7-e040-7492-86b2-ccfdc00cf6e2";

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "A test project",
  gitMainBranch: "main",
};

const buildRequest = async (snapshotId: string) =>
  GET(new Request(`http://localhost/api/trace/${snapshotId}`, { headers: await headers() }));

const createReplay = async (projectId: string, createdBy: string, tracePath: string | null) => {
  const build = await dbClient.builds.create({
    projectId,
    branch: "main",
    commitSha: "a".repeat(40),
    buildType: "playwright",
    artifactPath: `test/${crypto.randomUUID()}.tar.gz`,
    createdBy,
  });
  const [snapshot] = await dbClient.snapshots.createMany({
    values: [
      {
        buildId: build!.id,
        browser: "chromium",
        viewportWidth: 0,
        viewportName: "",
        targetId: "pays-by-card",
        mediaType: "video",
        tracePath,
      },
    ],
  });

  return snapshot!;
};

describe("GET /api/trace/[...path]", () => {
  test("should return 401 when there is no session", async () => {
    const response = await buildRequest(NONEXISTENT_SNAPSHOT_ID);

    expect(response.status).toBe(401);
  });

  test("should return 404 for a snapshot in a different organization", async ({ admin }) => {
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
    const snapshot = await createReplay(otherProject!.id, admin.id, "test/secret.zip");

    const response = await buildRequest(snapshot.id);

    expect(response.status).toBe(404);
  });

  test("should return 404 when the snapshot has no trace", async ({ admin }) => {
    const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
    const snapshot = await createReplay(addResult!.projectId, admin.id, null);

    const response = await buildRequest(snapshot.id);

    expect(response.status).toBe(404);
  });

  test("should return the snapshot's trace", async ({ admin }) => {
    const tracePath = `test/${crypto.randomUUID()}.zip`;
    await storage.uploadFile(tracePath, Buffer.from("trace"), "application/zip");
    const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
    const snapshot = await createReplay(addResult!.projectId, admin.id, tracePath);

    const response = await buildRequest(snapshot.id);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/zip");
    expect(await response.text()).toBe("trace");
  });
});
