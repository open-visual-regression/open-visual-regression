import { revalidatePath } from "next/cache";
import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import { dbClient } from "@ovr/db/client";
import { enqueueProjectPurge } from "@ovr/queue/producer";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");
vi.mock("@ovr/queue/producer");

const NONEXISTENT_PROJECT_ID = "01900000-0000-7000-8000-000000000000";

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "A test project",
  gitMainBranch: "main",
};

describe("projects", () => {
  describe("list", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.projects.list();
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return an empty list when the admin has no projects", async ({ admin: _ }) => {
      const [error, result] = await serverClient.projects.list();
      expect(error).toBeNull();
      expect(result?.projects).toHaveLength(0);
    });

    test("should return all projects belonging to the organization", async ({ admin: _ }) => {
      await serverClient.projects.add(TEST_PROJECT);
      await serverClient.projects.add({ ...TEST_PROJECT, projectName: "Second Project" });

      const [error, result] = await serverClient.projects.list();

      expect(error).toBeNull();
      expect(result?.projects).toHaveLength(2);
    });

    test("should return projects with the correct shape", async ({ admin: _ }) => {
      await serverClient.projects.add(TEST_PROJECT);

      const [error, result] = await serverClient.projects.list();

      expect(error).toBeNull();
      expect(result?.projects[0]).toMatchObject({
        name: TEST_PROJECT.projectName,
        description: TEST_PROJECT.projectDescription,
        gitMainBranch: TEST_PROJECT.gitMainBranch,
        retentionDays: 90,
      });
    });

    test("should only return projects matching the search", async ({ admin: _ }) => {
      await serverClient.projects.add(TEST_PROJECT);
      await serverClient.projects.add({ ...TEST_PROJECT, projectName: "Design System" });

      const [error, result] = await serverClient.projects.list({ search: "design" });

      expect(error).toBeNull();
      expect(result?.projects.map((project) => project.name)).toEqual(["Design System"]);
    });

    test("should paginate with the limit and cursor params", async ({ admin: _ }) => {
      await serverClient.projects.add(TEST_PROJECT);
      await serverClient.projects.add({ ...TEST_PROJECT, projectName: "Second Project" });
      await serverClient.projects.add({ ...TEST_PROJECT, projectName: "Third Project" });

      const [firstError, firstPage] = await serverClient.projects.list({ limit: 2 });

      expect(firstError).toBeNull();
      expect(firstPage?.projects).toHaveLength(2);
      expect(firstPage?.nextCursor).not.toBeNull();

      const [secondError, secondPage] = await serverClient.projects.list({
        limit: 2,
        cursor: firstPage!.nextCursor!,
      });

      expect(secondError).toBeNull();
      expect(secondPage?.projects).toHaveLength(1);
      expect(secondPage?.nextCursor).toBeNull();
    });
  });

  describe("count", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.projects.count();
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return 0 when the admin has no projects", async ({ admin: _ }) => {
      const [error, result] = await serverClient.projects.count();
      expect(error).toBeNull();
      expect(result?.total).toBe(0);
    });

    test("should return the total number of projects belonging to the organization", async ({
      admin: _,
    }) => {
      await serverClient.projects.add(TEST_PROJECT);
      await serverClient.projects.add({ ...TEST_PROJECT, projectName: "Second Project" });

      const [error, result] = await serverClient.projects.count();

      expect(error).toBeNull();
      expect(result?.total).toBe(2);
    });
  });

  describe("getOne", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.projects.getOne({ projectId: NONEXISTENT_PROJECT_ID });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return NOT_FOUND for an unknown project ID", async ({ admin: _ }) => {
      const [error] = await serverClient.projects.getOne({ projectId: NONEXISTENT_PROJECT_ID });
      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should return the project for a valid project ID", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error, result] = await serverClient.projects.getOne({ projectId });

      expect(error).toBeNull();
      expect(result?.project).toMatchObject({
        name: TEST_PROJECT.projectName,
        gitMainBranch: TEST_PROJECT.gitMainBranch,
        retentionDays: 90,
      });
    });

    test("should return the project with creator info", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error, result] = await serverClient.projects.getOne({ projectId });

      expect(error).toBeNull();
      expect(result?.project.creator).toMatchObject({
        id: admin.id,
        name: admin.name,
        email: admin.email,
      });
    });
  });

  describe("getBaselineBuild", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.projects.getBaselineBuild({
        projectId: NONEXISTENT_PROJECT_ID,
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return NOT_FOUND for an unknown project ID", async ({ admin: _ }) => {
      const [error] = await serverClient.projects.getBaselineBuild({
        projectId: NONEXISTENT_PROJECT_ID,
      });
      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should return null when the project has no baseline build", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);

      const [error, result] = await serverClient.projects.getBaselineBuild({
        projectId: addResult!.projectId,
      });

      expect(error).toBeNull();
      expect(result).toEqual({ build: null });
    });

    test("should return the latest successful main branch build", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const build = await dbClient.builds.create({
        projectId,
        branch: TEST_PROJECT.gitMainBranch,
        commitSha: "c".repeat(40),
        processingStatus: "success",
        artifactPath: "builds/seed/artifact",
        createdBy: admin.id,
      });

      const [error, result] = await serverClient.projects.getBaselineBuild({ projectId });

      expect(error).toBeNull();
      expect(result).toEqual({
        build: { id: build!.id, commitSha: build!.commitSha, createdAt: build!.createdAt },
      });
    });
  });

  describe("add", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.projects.add(TEST_PROJECT);
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.projects.add(TEST_PROJECT);
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return the project ID when created by an admin", async ({ admin: _ }) => {
      const [error, result] = await serverClient.projects.add(TEST_PROJECT);

      expect(error).toBeNull();
      expect(result?.projectId).toBeDefined();
    });

    test("should persist the project to the database", async ({ admin: _ }) => {
      await serverClient.projects.add(TEST_PROJECT);

      const [, listResult] = await serverClient.projects.list();

      expect(listResult?.projects).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: TEST_PROJECT.projectName })]),
      );
    });
  });

  describe("update", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.projects.update({
        id: NONEXISTENT_PROJECT_ID,
        patch: { retentionDays: 30 },
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.projects.update({
        id: NONEXISTENT_PROJECT_ID,
        patch: { retentionDays: 30 },
      });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return NOT_FOUND for an unknown project ID", async ({ admin: _ }) => {
      const [error] = await serverClient.projects.update({
        id: NONEXISTENT_PROJECT_ID,
        patch: { retentionDays: 30 },
      });
      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should return BAD_REQUEST when retentionDays is less than 1", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error] = await serverClient.projects.update({
        id: projectId,
        patch: { retentionDays: 0 },
      });

      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should let a project report to the combined status check", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error] = await serverClient.projects.update({
        id: projectId,
        patch: { combinedStatusCheck: true },
      });
      const [, result] = await serverClient.projects.getOne({ projectId });

      expect(error).toBeNull();
      expect(result?.project.combinedStatusCheck).toBe(true);
    });

    test("should update the project with a valid patch", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error] = await serverClient.projects.update({
        id: projectId,
        patch: { name: "Updated Name", retentionDays: 30 },
      });

      expect(error).toBeNull();

      const [, getResult] = await serverClient.projects.getOne({ projectId });
      expect(getResult?.project).toMatchObject({ name: "Updated Name", retentionDays: 30 });
    });

    test("should reload the page between screenshots until a project turns it off", async ({
      admin: _,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [, before] = await serverClient.projects.getOne({ projectId });
      expect(before?.project.reloadBetweenSnapshots).toBe(true);

      await serverClient.projects.update({
        id: projectId,
        patch: { reloadBetweenSnapshots: false },
      });

      const [, after] = await serverClient.projects.getOne({ projectId });
      expect(after?.project.reloadBetweenSnapshots).toBe(false);
    });

    test("should revalidate the layout after updating", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      vi.mocked(revalidatePath).mockClear();

      await serverClient.projects.update({
        id: addResult!.projectId,
        patch: { name: "Updated Name" },
      });

      expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    });
  });

  describe("deleteProject", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.projects.deleteProject({ id: NONEXISTENT_PROJECT_ID });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN when the session user is not an admin", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.projects.deleteProject({ id: NONEXISTENT_PROJECT_ID });
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return NOT_FOUND for an unknown project ID", async ({ admin: _ }) => {
      const [error] = await serverClient.projects.deleteProject({ id: NONEXISTENT_PROJECT_ID });
      expect(error?.code).toBe("NOT_FOUND");
      expect(enqueueProjectPurge).not.toHaveBeenCalled();
    });

    test("should delete the project and schedule its storage purge", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [error] = await serverClient.projects.deleteProject({ id: projectId });

      expect(error).toBeNull();
      expect(enqueueProjectPurge).toHaveBeenCalledWith({ projectId });

      const [getError] = await serverClient.projects.getOne({ projectId });
      expect(getError?.code).toBe("NOT_FOUND");
    });
  });
});
