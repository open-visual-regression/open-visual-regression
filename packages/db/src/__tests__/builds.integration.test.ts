import { eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";

import { dbClient } from "../client";
import { db } from "../db";
import {
  builds,
  gitIntegrations,
  organization as organizationTable,
  projects,
  type BuildProcessingStatus,
} from "../schema";
import { describe, expect, test } from "./fixtures";

describe("builds", () => {
  describe("create", () => {
    test("should create a build with queued processing status and worker capture mode by default", async ({
      project,
      user,
    }) => {
      const build = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/test/artifact",
        createdBy: user.id,
      });

      expect(build?.processingStatus).toBe("queued");
      expect(build?.reviewStatus).toBe("not_required");
      expect(build?.captureMode).toBe("worker");
    });
  });

  describe("removeMany", () => {
    test("should let a branch's merge-base build be purged, leaving the branch build without a base", async ({
      project,
      user,
      build: mainBuild,
    }) => {
      const branchBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "feature/x",
        commitSha: "b".repeat(40),
        baseBuildId: mainBuild.id,
        artifactPath: "builds/feature/artifact",
        createdBy: user.id,
      });

      await dbClient.transaction((tx) => dbClient.builds.removeMany(tx, [mainBuild.id]));

      expect(await dbClient.builds.findById(branchBuild!.id)).toMatchObject({ baseBuildId: null });
    });
  });

  describe("findById", () => {
    test("should return the build matching the given id", async ({ build }) => {
      const found = await dbClient.builds.findById(build.id);
      expect(found?.id).toBe(build.id);
    });
  });

  describe("updateProcessingStatus", () => {
    test("should update the build's processing status", async ({ build }) => {
      const updated = await dbClient.builds.updateProcessingStatus(build.id, "success");
      expect(updated?.processingStatus).toBe("success");
    });

    test.for(["success", "error", "canceled"] as const)(
      "records when the build completes as %s",
      async (processingStatus, { build }) => {
        const updated = await dbClient.builds.updateProcessingStatus(build.id, processingStatus);

        expect(updated?.completedAt).toEqual(expect.any(String));
      },
    );

    test("leaves completedAt unset while the build is still processing", async ({ build }) => {
      const updated = await dbClient.builds.updateProcessingStatus(build.id, "processing");

      expect(updated?.completedAt).toBeNull();
    });

    test("keeps the original timings when a finished build processes again", async ({ build }) => {
      await dbClient.builds.startProcessing(build.id);
      const finished = await dbClient.builds.updateProcessingStatus(build.id, "success");

      const reprocessing = await dbClient.builds.updateProcessingStatus(build.id, "processing");
      const refinished = await dbClient.builds.updateProcessingStatus(build.id, "error");

      expect(reprocessing).toMatchObject({
        startedAt: finished?.startedAt,
        completedAt: finished?.completedAt,
      });
      expect(refinished).toMatchObject({
        startedAt: finished?.startedAt,
        completedAt: finished?.completedAt,
      });
    });
  });

  describe("findMany", () => {
    test("should break a createdAt tie on the build id", async ({ build, project, user }) => {
      const sameInstant = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/seed/artifact",
        createdBy: user.id,
      });
      await db
        .update(builds)
        .set({ createdAt: build.createdAt })
        .where(eq(builds.id, sameInstant!.id));

      const newerThanFirst = await dbClient.builds.findMany({
        projectIds: [project.id],
        branches: ["main"],
        createdAfter: { createdAt: build.createdAt, id: build.id },
      });
      const newerThanSecond = await dbClient.builds.findMany({
        projectIds: [project.id],
        branches: ["main"],
        createdAfter: { createdAt: build.createdAt, id: sameInstant!.id },
      });

      expect(newerThanFirst.map(({ id }) => id)).toEqual([sameInstant!.id]);
      expect(newerThanSecond).toEqual([]);
    });

    test("should only return older in-flight builds on the same branch", async ({
      project,
      user,
    }) => {
      const create = async (branch: string, processingStatus: BuildProcessingStatus) =>
        (await dbClient.builds.create({
          projectId: project.id,
          branch,
          commitSha: "a".repeat(40),
          processingStatus,
          artifactPath: "builds/seed/artifact",
          createdBy: user.id,
        }))!;

      const queued = await create("feature", "queued");
      const processing = await create("feature", "processing");
      await create("feature", "success");
      await create("other-branch", "queued");
      const newest = await create("feature", "queued");

      const stale = await dbClient.builds.findMany({
        projectIds: [project.id],
        branches: ["feature"],
        processingStatuses: ["queued", "processing"],
        createdBefore: { createdAt: newest.createdAt, id: newest.id },
      });

      expect(stale.map(({ id }) => id).sort()).toEqual([queued.id, processing.id].sort());
    });
  });

  describe("runNumber", () => {
    test("numbers the builds of a commit on a branch in the order they were created", async ({
      project,
      user,
    }) => {
      const create = (branch: string, commitSha: string) =>
        dbClient.builds.create({
          projectId: project.id,
          branch,
          commitSha,
          artifactPath: "builds/test/artifact",
          createdBy: user.id,
        });
      const first = (await create("feature", "a".repeat(40)))!;
      const second = (await create("feature", "a".repeat(40)))!;
      const otherBranch = (await create("main", "a".repeat(40)))!;
      const otherCommit = (await create("feature", "b".repeat(40)))!;
      const third = (await create("feature", "a".repeat(40)))!;

      const found = await dbClient.builds.findMany({ projectIds: [project.id] });
      const runNumbers = Object.fromEntries(found.map((build) => [build.id, build.runNumber]));

      expect(runNumbers).toEqual({
        [first.id]: 1,
        [second.id]: 2,
        [third.id]: 3,
        [otherBranch.id]: 1,
        [otherCommit.id]: 1,
      });
      expect(await dbClient.builds.findRunNumber(third.id)).toBe(3);
    });

    test("counts canceled builds as runs", async ({ project, user }) => {
      const create = () =>
        dbClient.builds.create({
          projectId: project.id,
          branch: "feature",
          commitSha: "c".repeat(40),
          artifactPath: "builds/test/artifact",
          createdBy: user.id,
        });
      const canceled = (await create())!;
      await dbClient.builds.cancelIfInProgress(canceled.id, null);
      const rerun = (await create())!;

      expect(await dbClient.builds.findRunNumber(rerun.id)).toBe(2);
    });

    test("is undefined for a build that doesn't exist", async () => {
      expect(await dbClient.builds.findRunNumber(uuidv7())).toBeUndefined();
    });
  });

  describe("startProcessing", () => {
    test("moves a queued build to processing", async ({ build }) => {
      const updated = await dbClient.builds.startProcessing(build.id);

      expect(updated?.processingStatus).toBe("processing");
      expect(updated?.startedAt).toEqual(expect.any(String));
      expect(updated?.completedAt).toBeNull();
    });

    test("returns nothing to a later call, so only one call starts the build", async ({
      build,
    }) => {
      const first = await dbClient.builds.startProcessing(build.id);

      expect(await dbClient.builds.startProcessing(build.id)).toBeUndefined();
      expect((await dbClient.builds.findById(build.id))?.startedAt).toBe(first?.startedAt);
    });

    test.for(["processing", "success", "error", "canceled"] as const)(
      "leaves a %s build as it is",
      async (processingStatus, { build }) => {
        await dbClient.builds.updateProcessingStatus(build.id, processingStatus);

        expect(await dbClient.builds.startProcessing(build.id)).toBeUndefined();
        expect((await dbClient.builds.findById(build.id))?.processingStatus).toBe(processingStatus);
      },
    );
  });

  describe("cancelIfInProgress", () => {
    test("cancels a queued build and records who canceled it", async ({ build, user }) => {
      const updated = await dbClient.builds.cancelIfInProgress(build.id, user.id);

      expect(updated).toMatchObject({ processingStatus: "canceled", canceledBy: user.id });
      expect(updated?.completedAt).toEqual(expect.any(String));
    });

    test("records no user when the system cancels the build", async ({ build }) => {
      const updated = await dbClient.builds.cancelIfInProgress(build.id, null);

      expect(updated).toMatchObject({ processingStatus: "canceled", canceledBy: null });
    });

    test("cancels a processing build", async ({ build, user }) => {
      await dbClient.builds.updateProcessingStatus(build.id, "processing");

      const updated = await dbClient.builds.cancelIfInProgress(build.id, user.id);

      expect(updated).toMatchObject({ processingStatus: "canceled", canceledBy: user.id });
    });

    test("does not cancel a build that has already finished", async ({ build, user }) => {
      await dbClient.builds.updateProcessingStatus(build.id, "success");

      const updated = await dbClient.builds.cancelIfInProgress(build.id, user.id);

      expect(updated).toBeUndefined();
      expect(await dbClient.builds.findById(build.id)).toMatchObject({
        processingStatus: "success",
        canceledBy: null,
      });
    });
  });

  describe("updateResult", () => {
    test("should update the build's processing and review status together", async ({ build }) => {
      const updated = await dbClient.builds.updateResult(build.id, {
        processingStatus: "success",
        reviewStatus: "approved",
      });
      expect(updated).toMatchObject({ processingStatus: "success", reviewStatus: "approved" });
      expect(updated?.completedAt).toEqual(expect.any(String));
    });

    test("keeps completedAt when a later review changes the result", async ({ build }) => {
      const finalized = await dbClient.builds.updateResult(build.id, {
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      const reviewed = await dbClient.builds.updateResult(build.id, {
        processingStatus: "success",
        reviewStatus: "approved",
      });

      expect(reviewed?.completedAt).toBe(finalized?.completedAt);
    });

    test("leaves completedAt unset when a review lands while the build is processing", async ({
      build,
    }) => {
      const updated = await dbClient.builds.updateResult(build.id, {
        processingStatus: "processing",
        reviewStatus: "needs_review",
      });

      expect(updated?.completedAt).toBeNull();
    });
  });

  describe("findAll", () => {
    test("should return builds across all projects in the organization, most recent first", async ({
      organization,
      project,
      user,
    }) => {
      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
        })
        .returning();

      const older = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
        createdAt: "2024-01-01T00:00:00.000Z",
      });

      const newer = await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
        createdAt: "2024-01-02T00:00:00.000Z",
      });

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        limit: 10,
      });

      expect(total).toBe(2);
      expect(builds.map((build) => build.id)).toEqual([newer!.id, older!.id]);
      expect(builds[0]).toMatchObject({
        projectId: otherProject!.id,
        projectName: "Other Project",
        branch: "main",
        commitSha: "b".repeat(40),
        processingStatus: "queued",
        reviewStatus: "not_required",
      });
    });

    test("should not return builds belonging to other organizations", async ({
      organization,
      project,
      user,
    }) => {
      const [otherOrg] = await db
        .insert(organizationTable)
        .values({ id: uuidv7(), name: "Other Org", slug: uuidv7(), createdAt: new Date() })
        .returning();

      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Org Project",
          gitMainBranch: "main",
          organizationId: otherOrg!.id,
          creatorId: user.id,
        })
        .returning();

      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });

      await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        limit: 10,
      });

      expect(total).toBe(1);
      expect(builds.map((build) => build.projectId)).toEqual([project.id]);
    });

    test("should only return builds for the given projects", async ({
      organization,
      project,
      user,
    }) => {
      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
        })
        .returning();

      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });

      const otherProjectBuild = await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        projectIds: [otherProject!.id],
        limit: 10,
      });

      expect(total).toBe(1);
      expect(builds.map((build) => build.id)).toEqual([otherProjectBuild!.id]);
    });

    test("should only return builds matching the given processing status", async ({
      organization,
      project,
      user,
      build: queuedBuild,
    }) => {
      const successBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.updateProcessingStatus(successBuild!.id, "success");

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        processingStatus: "success",
        limit: 10,
      });

      expect(total).toBe(1);
      expect(builds.map((build) => build.id)).toEqual([successBuild!.id]);
      expect(queuedBuild.processingStatus).toBe("queued");
    });

    test("should only return builds with a name matching the search term", async ({
      organization,
      project,
      user,
    }) => {
      const matchingBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        name: "fix: cart total rounding",
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });

      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        name: "feat: add checkout flow",
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        search: "cart",
        limit: 10,
      });

      expect(total).toBe(1);
      expect(builds.map((build) => build.id)).toEqual([matchingBuild!.id]);
    });

    test("should not match the search term against branch, commit sha, or author", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "cart-feature",
        commitSha: "cartcartcartcartcartcartcartcartcartcart",
        author: "cart bot",
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        search: "cart",
        limit: 10,
      });

      expect(total).toBe(0);
      expect(builds).toHaveLength(0);
    });

    test("should paginate with the limit and cursor params", async ({
      organization,
      project,
      user,
    }) => {
      for (let i = 0; i < 3; i++) {
        await dbClient.builds.create({
          projectId: project.id,
          branch: "main",
          commitSha: i.toString().repeat(40),
          artifactPath: `builds/${i}/artifact`,
          createdBy: user.id,
          createdAt: `2024-01-0${i + 1}T00:00:00.000Z`,
        });
      }

      const firstPage = await dbClient.builds.findAll({
        organizationId: organization.id,
        limit: 2,
      });

      expect(firstPage.total).toBe(3);
      expect(firstPage.builds.map((build) => build.commitSha)).toEqual([
        "2".repeat(40),
        "1".repeat(40),
      ]);
      expect(firstPage.nextCursor).not.toBeNull();

      const secondPage = await dbClient.builds.findAll({
        organizationId: organization.id,
        limit: 2,
        cursor: firstPage.nextCursor!,
      });

      expect(secondPage.builds.map((build) => build.commitSha)).toEqual(["0".repeat(40)]);
      expect(secondPage.nextCursor).toBeNull();
    });

    test("should return the oldest builds first when sorted ascending", async ({
      organization,
      project,
      user,
    }) => {
      const older = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
        createdAt: "2024-01-01T00:00:00.000Z",
      });

      const newer = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
        createdAt: "2024-01-02T00:00:00.000Z",
      });

      const { builds } = await dbClient.builds.findAll({
        organizationId: organization.id,
        sortDirection: "asc",
        limit: 10,
      });

      expect(builds.map((build) => build.id)).toEqual([older!.id, newer!.id]);
    });

    test("should only return builds matching one of the given status filters", async ({
      organization,
      project,
      user,
      build: queuedBuild,
    }) => {
      const approvedBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.updateResult(approvedBuild!.id, {
        processingStatus: "success",
        reviewStatus: "approved",
      });

      const unchangedBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "c".repeat(40),
        artifactPath: "builds/c/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.updateResult(unchangedBuild!.id, {
        processingStatus: "success",
        reviewStatus: "unchanged",
      });

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        statuses: [
          { processingStatus: "queued" },
          { processingStatus: "success", reviewStatus: "approved" },
        ],
        limit: 10,
      });

      expect(total).toBe(2);
      expect(builds.map((build) => build.id).sort()).toEqual(
        [queuedBuild.id, approvedBuild!.id].sort(),
      );
      expect(builds.map((build) => build.id)).not.toContain(unchangedBuild!.id);
    });

    test("should only return builds matching one of the given branches", async ({
      organization,
      project,
      user,
      build: mainBuild,
    }) => {
      const featureBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "feature/onboarding",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        branches: ["feature/onboarding"],
        limit: 10,
      });

      expect(total).toBe(1);
      expect(builds.map((build) => build.id)).toEqual([featureBuild!.id]);
      expect(builds.map((build) => build.id)).not.toContain(mainBuild.id);
    });

    test("should only return builds matching one of the given authors", async ({
      organization,
      project,
      user,
    }) => {
      const jordanBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
        author: "Jordan Lee",
      });

      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
        author: "Alex Kim",
      });

      const { builds, total } = await dbClient.builds.findAll({
        organizationId: organization.id,
        authors: ["Jordan Lee"],
        limit: 10,
      });

      expect(total).toBe(1);
      expect(builds.map((build) => build.id)).toEqual([jordanBuild!.id]);
    });
  });

  describe("findBranches", () => {
    test("should return the distinct branches captured for the project, sorted alphabetically", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "release",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "develop",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "develop",
        commitSha: "c".repeat(40),
        artifactPath: "builds/c/artifact",
        createdBy: user.id,
      });

      const branches = await dbClient.builds.findBranches(
        { organizationId: organization.id, projectId: project.id },
        { limit: 20 },
      );

      expect(branches).toEqual(["develop", "release"]);
    });

    test("should only return branches matching the search term", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "feature/onboarding",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });

      const branches = await dbClient.builds.findBranches(
        { organizationId: organization.id, projectId: project.id },
        { search: "feat", limit: 20 },
      );

      expect(branches).toEqual(["feature/onboarding"]);
    });

    test("should list a branch that exactly matches the search first, even past the limit", async ({
      organization,
      project,
      user,
    }) => {
      for (let index = 0; index < 5; index++) {
        await dbClient.builds.create({
          projectId: project.id,
          branch: `a-${index}-main`,
          commitSha: index.toString().repeat(40),
          artifactPath: `builds/${index}/artifact`,
          createdBy: user.id,
        });
      }
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "f".repeat(40),
        artifactPath: "builds/f/artifact",
        createdBy: user.id,
      });

      const branches = await dbClient.builds.findBranches(
        { organizationId: organization.id, projectId: project.id },
        { search: "MAIN", limit: 3 },
      );

      expect(branches).toEqual(["main", "a-0-main", "a-1-main"]);
    });

    test("should list the project's default branch first, even past the limit", async ({
      organization,
      project,
      user,
    }) => {
      for (const branch of ["develop", "feature/a", "main"]) {
        await dbClient.builds.create({
          projectId: project.id,
          branch,
          commitSha: uuidv7().replaceAll("-", ""),
          artifactPath: `builds/${branch}/artifact`,
          createdBy: user.id,
        });
      }

      const branches = await dbClient.builds.findBranches(
        { organizationId: organization.id, projectId: project.id },
        { limit: 2 },
      );

      expect(branches).toEqual(["main", "develop"]);
    });

    test("should list a branch that exactly matches the search ahead of the default branch", async ({
      organization,
      project,
      user,
    }) => {
      for (const branch of ["admin", "in", "main"]) {
        await dbClient.builds.create({
          projectId: project.id,
          branch,
          commitSha: uuidv7().replaceAll("-", ""),
          artifactPath: `builds/${branch}/artifact`,
          createdBy: user.id,
        });
      }

      const branches = await dbClient.builds.findBranches(
        { organizationId: organization.id, projectId: project.id },
        { search: "in", limit: 20 },
      );

      expect(branches).toEqual(["in", "main", "admin"]);
    });

    test("should list every project's default branch first across an organization", async ({
      organization,
      project,
      user,
    }) => {
      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "trunk",
          organizationId: organization.id,
          creatorId: user.id,
        })
        .returning();

      for (const [projectId, branch] of [
        [project.id, "develop"],
        [project.id, "main"],
        [otherProject!.id, "feature/a"],
        [otherProject!.id, "trunk"],
      ] as const) {
        await dbClient.builds.create({
          projectId,
          branch,
          commitSha: uuidv7().replaceAll("-", ""),
          artifactPath: `builds/${branch}/artifact`,
          createdBy: user.id,
        });
      }

      const branches = await dbClient.builds.findBranches(
        { organizationId: organization.id },
        { limit: 20 },
      );

      expect(branches).toEqual(["main", "trunk", "develop", "feature/a"]);
    });

    test("should cap the number of branches at the given limit", async ({
      organization,
      project,
      user,
    }) => {
      for (let index = 0; index < 5; index++) {
        await dbClient.builds.create({
          projectId: project.id,
          branch: `branch-${index}`,
          commitSha: index.toString().repeat(40),
          artifactPath: `builds/${index}/artifact`,
          createdBy: user.id,
        });
      }

      const branches = await dbClient.builds.findBranches(
        { organizationId: organization.id, projectId: project.id },
        { limit: 3 },
      );

      expect(branches).toEqual(["branch-0", "branch-1", "branch-2"]);
    });

    test("should not return branches captured for a different project", async ({
      organization,
      project,
      user,
    }) => {
      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
        })
        .returning();

      await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });

      const branches = await dbClient.builds.findBranches(
        { organizationId: organization.id, projectId: project.id },
        { limit: 20 },
      );
      expect(branches).toEqual([]);
    });
  });

  describe("findAuthors", () => {
    test("should return the distinct non-null authors captured for the project, sorted alphabetically", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
        author: "Jordan Lee",
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
        author: "Alex Kim",
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "c".repeat(40),
        artifactPath: "builds/c/artifact",
        createdBy: user.id,
      });

      const authors = await dbClient.builds.findAuthors(
        { organizationId: organization.id, projectId: project.id },
        { limit: 20 },
      );

      expect(authors).toEqual(["Alex Kim", "Jordan Lee"]);
    });

    test("should only return authors matching the search term", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
        author: "Jordan Lee",
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
        author: "Alex Kim",
      });

      const authors = await dbClient.builds.findAuthors(
        { organizationId: organization.id, projectId: project.id },
        { search: "kim", limit: 20 },
      );

      expect(authors).toEqual(["Alex Kim"]);
    });

    test("should list an author that exactly matches the search first", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
        author: "Alex Kimball",
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
        author: "Kim",
      });

      const authors = await dbClient.builds.findAuthors(
        { organizationId: organization.id, projectId: project.id },
        { search: "kim", limit: 20 },
      );

      expect(authors).toEqual(["Kim", "Alex Kimball"]);
    });
  });

  describe("findCommitShas", () => {
    test("should return the distinct commit shas captured for the project, most recent first", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/c/artifact",
        createdBy: user.id,
      });

      const commitShas = await dbClient.builds.findCommitShas(
        { organizationId: organization.id, projectId: project.id },
        { limit: 20 },
      );

      expect(commitShas).toEqual(["a".repeat(40), "b".repeat(40)]);
    });

    test("should only return commit shas matching the search term", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });

      const commitShas = await dbClient.builds.findCommitShas(
        { organizationId: organization.id, projectId: project.id },
        { search: "bbb", limit: 20 },
      );

      expect(commitShas).toEqual(["b".repeat(40)]);
    });
  });

  describe("findStatuses", () => {
    test("should return the distinct derived display statuses present in the project, in canonical order", async ({
      organization,
      project,
      user,
    }) => {
      await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });

      const unchangedBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.updateResult(unchangedBuild!.id, {
        processingStatus: "success",
        reviewStatus: "not_required",
      });

      const needsReviewBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "c".repeat(40),
        artifactPath: "builds/c/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.updateResult(needsReviewBuild!.id, {
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      const duplicateNeedsReviewBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "d".repeat(40),
        artifactPath: "builds/d/artifact",
        createdBy: user.id,
      });
      await dbClient.builds.updateResult(duplicateNeedsReviewBuild!.id, {
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      const statuses = await dbClient.builds.findStatuses({
        organizationId: organization.id,
        projectId: project.id,
      });

      expect(statuses).toEqual(["queued", "needs_review", "unchanged"]);
    });

    test("should not return statuses for a different project", async ({
      organization,
      project,
      user,
    }) => {
      const [otherProject] = await db
        .insert(projects)
        .values({
          name: "Other Project",
          gitMainBranch: "main",
          organizationId: organization.id,
          creatorId: user.id,
        })
        .returning();

      await dbClient.builds.create({
        projectId: otherProject!.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/a/artifact",
        createdBy: user.id,
      });

      const statuses = await dbClient.builds.findStatuses({
        organizationId: organization.id,
        projectId: project.id,
      });
      expect(statuses).toEqual([]);
    });
  });

  describe("findLatestForCommit", () => {
    const COMMIT_SHA = "c".repeat(40);

    const createProject = async (organizationId: string, creatorId: string, name: string) => {
      const [created] = await db
        .insert(projects)
        .values({ name, gitMainBranch: "main", organizationId, creatorId })
        .returning();
      return created!;
    };

    const connect = (projectId: string) =>
      db.insert(gitIntegrations).values({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
      });

    const createBuild = (
      projectId: string,
      createdBy: string,
      commitSha = COMMIT_SHA,
      combinedStatusCheck = false,
    ) =>
      dbClient.builds.create({
        projectId,
        branch: "feature/x",
        commitSha,
        artifactPath: `builds/${uuidv7()}/artifact`,
        createdBy,
        combinedStatusCheck,
      });

    test("should return the latest build of each project, with its integration", async ({
      organization,
      project,
      user,
    }) => {
      const otherProject = await createProject(organization.id, user.id, "Other Project");
      await connect(project.id);
      await connect(otherProject.id);

      const replaced = await createBuild(project.id, user.id);
      const latest = await createBuild(project.id, user.id);
      const otherLatest = await createBuild(otherProject.id, user.id);

      const found = await dbClient.builds.findLatestForCommit({
        organizationId: organization.id,
        commitSha: COMMIT_SHA,
      });

      expect(found.map((build) => build.id).sort()).toEqual([latest!.id, otherLatest!.id].sort());
      expect(found.map((build) => build.id)).not.toContain(replaced!.id);
      expect(found.find((build) => build.id === latest!.id)).toMatchObject({
        projectId: project.id,
        combinedStatusCheck: false,
        branch: "feature/x",
        commitSha: COMMIT_SHA,
        processingStatus: "queued",
        reviewStatus: "not_required",
        integration: {
          provider: "github",
          repoIdentifier: "acme/web",
          authType: "github_app",
          statusChecksEnabled: true,
        },
      });
    });

    test("should include projects without a git integration, with no integration", async ({
      organization,
      project,
      user,
    }) => {
      const build = await createBuild(project.id, user.id);

      const found = await dbClient.builds.findLatestForCommit({
        organizationId: organization.id,
        commitSha: COMMIT_SHA,
      });

      expect(found).toEqual([expect.objectContaining({ id: build!.id, integration: null })]);
    });

    test("should say whether the build reports to the combined check, whatever its project says now", async ({
      organization,
      project,
      user,
    }) => {
      const build = await createBuild(project.id, user.id, COMMIT_SHA, true);

      const found = await dbClient.builds.findLatestForCommit({
        organizationId: organization.id,
        commitSha: COMMIT_SHA,
      });

      expect(found).toEqual([
        expect.objectContaining({ id: build!.id, combinedStatusCheck: true }),
      ]);
    });

    test("should leave out builds of other commits and other organizations", async ({
      organization,
      project,
      user,
    }) => {
      const [otherOrg] = await db
        .insert(organizationTable)
        .values({ id: uuidv7(), name: "Other Org", slug: uuidv7(), createdAt: new Date() })
        .returning();
      const otherOrgProject = await createProject(otherOrg!.id, user.id, "Other Org Project");
      await connect(project.id);
      await connect(otherOrgProject.id);

      await createBuild(project.id, user.id, "d".repeat(40));
      await createBuild(otherOrgProject.id, user.id);

      expect(
        await dbClient.builds.findLatestForCommit({
          organizationId: organization.id,
          commitSha: COMMIT_SHA,
        }),
      ).toEqual([]);
    });
  });

  describe("findStale", () => {
    const OLD_TIMESTAMP = "2020-01-01T00:00:00.000Z";
    const CUTOFF = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    test("should return a build that is old with no recent snapshot or diff activity", async ({
      project,
      user,
    }) => {
      const build = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/stale/artifact",
        createdBy: user.id,
        createdAt: OLD_TIMESTAMP,
        updatedAt: OLD_TIMESTAMP,
      });

      const staleIds = (await dbClient.builds.findStale(CUTOFF, 100)).map(({ id }) => id);
      expect(staleIds).toContain(build!.id);
    });

    test("should not return a build younger than the stale window", async ({ project, user }) => {
      const build = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/fresh/artifact",
        createdBy: user.id,
      });

      const staleIds = (await dbClient.builds.findStale(CUTOFF, 100)).map(({ id }) => id);
      expect(staleIds).not.toContain(build!.id);
    });

    test("should not return a build whose snapshots updated recently even if the build itself is old", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const build = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/progressing/artifact",
        createdBy: user.id,
        createdAt: OLD_TIMESTAMP,
        updatedAt: OLD_TIMESTAMP,
      });

      await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build!.id,
            ...captureConfiguration,
            targetId: "story-a",
            updatedAt: new Date().toISOString(),
          },
        ],
      });

      const staleIds = (await dbClient.builds.findStale(CUTOFF, 100)).map(({ id }) => id);
      expect(staleIds).not.toContain(build!.id);
    });

    test("should not return a build whose diffs updated recently even if the build itself is old", async ({
      project,
      user,
      captureConfiguration,
    }) => {
      const build = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/diff-progressing/artifact",
        createdBy: user.id,
        createdAt: OLD_TIMESTAMP,
        updatedAt: OLD_TIMESTAMP,
      });

      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build!.id,
            ...captureConfiguration,
            targetId: "story-a",
            status: "success",
            updatedAt: OLD_TIMESTAMP,
          },
        ],
      });

      await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        updatedAt: new Date().toISOString(),
      });

      const staleIds = (await dbClient.builds.findStale(CUTOFF, 100)).map(({ id }) => id);
      expect(staleIds).not.toContain(build!.id);
    });

    test("should not return a build that already reached a terminal processing status", async ({
      project,
      user,
    }) => {
      const build = await dbClient.builds.create({
        projectId: project.id,
        branch: "main",
        commitSha: "a".repeat(40),
        artifactPath: "builds/done/artifact",
        createdBy: user.id,
        createdAt: OLD_TIMESTAMP,
        updatedAt: OLD_TIMESTAMP,
      });
      await dbClient.builds.updateProcessingStatus(build!.id, "success");

      const staleIds = (await dbClient.builds.findStale(CUTOFF, 100)).map(({ id }) => id);
      expect(staleIds).not.toContain(build!.id);
    });

    test("should return only the builds after the cursor", async ({ project, user }) => {
      const [olderBuild, newerBuild] = await Promise.all(
        [OLD_TIMESTAMP, "2020-01-02T00:00:00.000Z"].map((createdAt) =>
          dbClient.builds.create({
            projectId: project.id,
            branch: "main",
            commitSha: "a".repeat(40),
            artifactPath: `builds/stale-${createdAt}/artifact`,
            createdBy: user.id,
            createdAt,
            updatedAt: createdAt,
          }),
        ),
      );

      const staleBuilds = await dbClient.builds.findStale(CUTOFF, 100, {
        id: olderBuild!.id,
        createdAt: olderBuild!.createdAt,
      });
      const staleIds = staleBuilds.map(({ id }) => id);

      expect(staleIds).not.toContain(olderBuild!.id);
      expect(staleBuilds).toContainEqual({
        id: newerBuild!.id,
        projectId: project.id,
        createdAt: newerBuild!.createdAt,
      });
    });
  });

  describe("summarizeInProgress", () => {
    const OLD_TIMESTAMP = "2020-01-01T00:00:00.000Z";

    test("should count queued and processing builds with when the oldest of each was created", async ({
      project,
      user,
    }) => {
      const create = (createdAt?: string) =>
        dbClient.builds.create({
          projectId: project.id,
          branch: "main",
          commitSha: "a".repeat(40),
          artifactPath: "builds/in-progress/artifact",
          createdBy: user.id,
          createdAt,
        });
      await create(OLD_TIMESTAMP);
      await create();
      const processing = await create();
      await dbClient.builds.updateProcessingStatus(processing!.id, "processing");
      const finished = await create(OLD_TIMESTAMP);
      await dbClient.builds.updateProcessingStatus(finished!.id, "success");

      const summary = await dbClient.builds.summarizeInProgress();

      expect(summary).toHaveLength(2);
      expect(summary).toContainEqual({
        processingStatus: "queued",
        count: 2,
        oldestCreatedAt: expect.stringContaining("2020-01-01"),
      });
      expect(summary).toContainEqual({
        processingStatus: "processing",
        count: 1,
        oldestCreatedAt: processing!.createdAt,
      });
    });

    test("should return nothing when no build is in progress", async () => {
      expect(await dbClient.builds.summarizeInProgress()).toEqual([]);
    });
  });
});
