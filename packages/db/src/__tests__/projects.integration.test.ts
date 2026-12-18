import { eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";

import { dbClient } from "../client";
import { db } from "../db";
import { organization as organizationTable, projects, user as userTable } from "../schema";
import { describe, expect, test } from "./fixtures";

describe("projects", () => {
  describe("listProjects", () => {
    test("should only return projects belonging to the given organization", async ({
      organization,
      project,
      user,
    }) => {
      const [otherOrg] = await db
        .insert(organizationTable)
        .values({ id: uuidv7(), name: "Other Org", slug: uuidv7(), createdAt: new Date() })
        .returning();

      await db.insert(projects).values({
        name: "Other Org Project",
        gitMainBranch: "main",
        organizationId: otherOrg!.id,
        creatorId: user.id,
      });

      const found = await dbClient.projects.listProjects({
        organizationId: organization.id,
        limit: 10,
        offset: 0,
      });

      expect(found.map((p) => p.id)).toEqual([project.id]);
    });

    test("should return the most recently created project first", async ({
      organization,
      user,
    }) => {
      const [older] = await db
        .insert(projects)
        .values({
          name: "Older Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
          createdAt: "2024-01-01T00:00:00.000Z",
        })
        .returning();

      const [newer] = await db
        .insert(projects)
        .values({
          name: "Newer Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
          createdAt: "2024-01-02T00:00:00.000Z",
        })
        .returning();

      const found = await dbClient.projects.listProjects({
        organizationId: organization.id,
        limit: 10,
        offset: 0,
      });

      expect(found.map((p) => p.id)).toEqual([newer!.id, older!.id]);
    });

    test("should respect the limit and offset params", async ({ organization, user }) => {
      const created = await Promise.all(
        [0, 1, 2].map((i) =>
          db
            .insert(projects)
            .values({
              name: `Project ${i}`,
              gitMainBranch: "main",
              organizationId: organization.id,
              creatorId: user.id,
              createdAt: `2024-01-0${i + 1}T00:00:00.000Z`,
            })
            .returning(),
        ),
      );
      const [, middle] = created.map(([p]) => p!);

      const found = await dbClient.projects.listProjects({
        organizationId: organization.id,
        limit: 1,
        offset: 1,
      });

      expect(found.map((p) => p.id)).toEqual([middle!.id]);
    });

    test("should return every project when limit and offset are omitted", async ({
      organization,
      project,
      user,
    }) => {
      const [second] = await db
        .insert(projects)
        .values({
          name: "Second Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
          createdAt: "2024-01-01T00:00:00.000Z",
        })
        .returning();

      const found = await dbClient.projects.listProjects({ organizationId: organization.id });

      expect(found.map((p) => p.id)).toEqual([project.id, second!.id]);
    });
  });

  describe("findAll", () => {
    test("should only return projects belonging to the given organization", async ({
      organization,
      project,
      user,
    }) => {
      const [otherOrg] = await db
        .insert(organizationTable)
        .values({ id: uuidv7(), name: "Other Org", slug: uuidv7(), createdAt: new Date() })
        .returning();

      await db.insert(projects).values({
        name: "Other Org Project",
        gitMainBranch: "main",
        organizationId: otherOrg!.id,
        creatorId: user.id,
      });

      const { projects: found } = await dbClient.projects.findAll({
        organizationId: organization.id,
        limit: 10,
      });

      expect(found.map((p) => p.id)).toEqual([project.id]);
    });

    test("should only return projects whose name contains the search, ignoring case", async ({
      organization,
      user,
    }) => {
      await db.insert(projects).values(
        ["Design System", "Marketing Site", "System Docs"].map((name) => ({
          name,
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
        })),
      );

      const { projects: found } = await dbClient.projects.findAll({
        organizationId: organization.id,
        search: "SYSTEM",
        limit: 10,
      });

      expect(found.map((p) => p.name)).toEqual(["Design System", "System Docs"]);
    });

    test("should sort projects with the same build count alphabetically", async ({
      organization,
      user,
    }) => {
      const [alpha] = await db
        .insert(projects)
        .values({
          name: "Alpha Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
          createdAt: "2024-01-01T00:00:00.000Z",
        })
        .returning();

      const [zebra] = await db
        .insert(projects)
        .values({
          name: "Zebra Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
          createdAt: "2024-01-02T00:00:00.000Z",
        })
        .returning();

      const { projects: found } = await dbClient.projects.findAll({
        organizationId: organization.id,
        limit: 10,
      });

      expect(found.map((p) => p.id)).toEqual([alpha!.id, zebra!.id]);
    });

    test("should return projects with the most builds first", async ({ organization, user }) => {
      const [fewBuilds, manyBuilds, noBuilds] = await Promise.all(
        [3, 10, 0].map(async (totalBuildsCount, i) => {
          const [p] = await db
            .insert(projects)
            .values({
              name: `Project ${i}`,
              gitMainBranch: "main",
              organizationId: organization.id,
              creatorId: user.id,
              totalBuildsCount,
            })
            .returning();
          return p!;
        }),
      );

      const firstPage = await dbClient.projects.findAll({
        organizationId: organization.id,
        limit: 2,
      });

      expect(firstPage.projects.map((p) => p.id)).toEqual([manyBuilds!.id, fewBuilds!.id]);

      const secondPage = await dbClient.projects.findAll({
        organizationId: organization.id,
        limit: 2,
        cursor: firstPage.nextCursor!,
      });

      expect(secondPage.projects.map((p) => p.id)).toEqual([noBuilds!.id]);
    });

    test("should paginate with the limit and cursor params", async ({ organization, user }) => {
      const created = await Promise.all(
        [0, 1, 2].map((i) =>
          db
            .insert(projects)
            .values({
              name: `Project ${i}`,
              gitMainBranch: "main",
              organizationId: organization.id,
              creatorId: user.id,
              createdAt: `2024-01-0${i + 1}T00:00:00.000Z`,
            })
            .returning(),
        ),
      );
      const [first, second, third] = created.map(([p]) => p!);

      const firstPage = await dbClient.projects.findAll({
        organizationId: organization.id,
        limit: 2,
      });

      expect(firstPage.projects.map((p) => p.id)).toEqual([first!.id, second!.id]);
      expect(firstPage.nextCursor).not.toBeNull();

      const secondPage = await dbClient.projects.findAll({
        organizationId: organization.id,
        limit: 2,
        cursor: firstPage.nextCursor!,
      });

      expect(secondPage.projects.map((p) => p.id)).toEqual([third!.id]);
      expect(secondPage.nextCursor).toBeNull();
    });
  });

  describe("countProjects", () => {
    test("should return 0 when the organization has no projects", async ({ organization }) => {
      const total = await dbClient.projects.countProjects({ organizationId: organization.id });
      expect(total).toBe(0);
    });

    test("should return the total number of projects for the organization", async ({
      organization,
      project: _project,
      user,
    }) => {
      await db.insert(projects).values({
        name: "Second Project",
        gitMainBranch: "main",
        organizationId: organization.id,
        creatorId: user.id,
      });

      const total = await dbClient.projects.countProjects({ organizationId: organization.id });
      expect(total).toBe(2);
    });

    test("should not count projects belonging to other organizations", async ({
      organization,
      project: _project,
      user,
    }) => {
      const [otherOrg] = await db
        .insert(organizationTable)
        .values({ id: uuidv7(), name: "Other Org", slug: uuidv7(), createdAt: new Date() })
        .returning();

      await db.insert(projects).values({
        name: "Other Org Project",
        gitMainBranch: "main",
        organizationId: otherOrg!.id,
        creatorId: user.id,
      });

      const total = await dbClient.projects.countProjects({ organizationId: organization.id });
      expect(total).toBe(1);
    });
  });

  describe("deleteProject", () => {
    test("should delete the project and cascade its builds and snapshots", async ({
      project,
      build,
      captureConfiguration,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...captureConfiguration, targetId: "story-a" }],
      });

      const deleted = await dbClient.projects.deleteProject(project.id, project.organizationId);

      expect(deleted?.id).toBe(project.id);
      expect(await dbClient.projects.findById(project.id)).toBeUndefined();
      expect(await dbClient.builds.findById(build.id)).toBeUndefined();
      expect(await dbClient.snapshots.findById(snapshot!.id)).toBeUndefined();
    });

    test("should not delete a project belonging to another organization", async ({ project }) => {
      const [otherOrg] = await db
        .insert(organizationTable)
        .values({ id: uuidv7(), name: "Other Org", slug: uuidv7(), createdAt: new Date() })
        .returning();

      const deleted = await dbClient.projects.deleteProject(project.id, otherOrg!.id);

      expect(deleted).toBeUndefined();
      expect(await dbClient.projects.findById(project.id)).toMatchObject({ id: project.id });
    });
  });

  describe("deleting the project's creator", () => {
    test("should keep the project and clear its creator", async ({ organization }) => {
      const [creator] = await db
        .insert(userTable)
        .values({ id: uuidv7(), name: "Departed Admin", email: `${uuidv7()}@example.com` })
        .returning();
      const [created] = await db
        .insert(projects)
        .values({
          name: "Orphaned Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: creator!.id,
        })
        .returning();

      await db.delete(userTable).where(eq(userTable.id, creator!.id));

      const project = await dbClient.projects.getProject({
        projectId: created!.id,
        organizationId: organization.id,
      });
      expect(project).toMatchObject({ id: created!.id, creator: null });
    });
  });

  describe("storageOutbox.removeByProject", () => {
    test("should remove only the given project's outbox rows", async ({ project, build }) => {
      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: project.organizationId,
          creatorId: project.creatorId,
        })
        .returning();

      await dbClient.storageOutbox.insertMany(db, [
        { projectId: project.id, buildId: build.id, prefix: `${project.id}/builds/${build.id}/` },
        {
          projectId: otherProject!.id,
          buildId: build.id,
          prefix: `${otherProject!.id}/builds/${build.id}/`,
        },
      ]);

      await dbClient.storageOutbox.removeByProject(db, project.id);

      expect(await dbClient.storageOutbox.findByProject(project.id)).toHaveLength(0);
      expect(await dbClient.storageOutbox.findByProject(otherProject!.id)).toHaveLength(1);
    });
  });
});
