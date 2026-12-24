import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { projects, type snapshots } from "@ovr/db/schema";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "A test project",
  gitMainBranch: "main",
};

const HOUR_MS = 60 * 60 * 1000;

const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS).toISOString();

const createProject = async () => {
  const [, result] = await serverClient.projects.add(TEST_PROJECT);
  return result!.projectId;
};

const createBuild = async (projectId: string, createdAt: string) =>
  (await dbClient.builds.create({
    projectId,
    branch: "main",
    commitSha: "a".repeat(40),
    artifactPath: "builds/seed/artifact",
    createdAt,
  }))!;

const createSnapshot = (buildId: string, values: Partial<typeof snapshots.$inferInsert>) =>
  dbClient.snapshots.createMany({
    values: [{ buildId, viewportName: "desktop", targetId: "target-a", ...values }],
  });

describe("stats", () => {
  describe("getPastDay", () => {
    test("should return UNAUTHORIZED without a session", async () => {
      const [error] = await serverClient.stats.getPastDay();

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("counts the builds created in the past day", async ({ admin: _ }) => {
      const projectId = await createProject();
      await createBuild(projectId, hoursAgo(23));
      await createBuild(projectId, hoursAgo(25));

      const [error, result] = await serverClient.stats.getPastDay();

      expect(error).toBeNull();
      expect(result?.buildCount).toBe(1);
    });

    test("counts the snapshots that finished in the past day, whatever their build's age", async ({
      admin: _,
    }) => {
      const build = await createBuild(await createProject(), hoursAgo(48));
      await createSnapshot(build.id, { status: "success", completedAt: hoursAgo(1) });
      await createSnapshot(build.id, { status: "error", completedAt: hoursAgo(23) });
      await createSnapshot(build.id, { status: "success", completedAt: hoursAgo(25) });

      const [, result] = await serverClient.stats.getPastDay();

      expect(result).toEqual({ buildCount: 0, snapshotCount: 2 });
    });

    test("leaves out snapshots that weren't captured", async ({ admin: _ }) => {
      const build = await createBuild(await createProject(), hoursAgo(1));
      await createSnapshot(build.id, { status: "canceled", completedAt: hoursAgo(1) });
      await createSnapshot(build.id, { status: "skipped" });
      await createSnapshot(build.id, { status: "processing" });

      const [, result] = await serverClient.stats.getPastDay();

      expect(result?.snapshotCount).toBe(0);
    });

    test("leaves out other organizations", async ({ admin, organization }) => {
      const [project] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: admin.id,
        })
        .returning();
      const build = await createBuild(project!.id, hoursAgo(1));
      await createSnapshot(build.id, { status: "success", completedAt: hoursAgo(1) });

      const [, result] = await serverClient.stats.getPastDay();

      expect(result).toEqual({ buildCount: 0, snapshotCount: 0 });
    });
  });
});
