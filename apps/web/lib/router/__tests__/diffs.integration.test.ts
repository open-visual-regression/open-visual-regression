import { convertSetCookieToCookie } from "better-auth/test";
import { headers } from "next/headers";
import { v7 as uuidv7 } from "uuid";
import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { organization, projects } from "@ovr/db/schema";

import { auth } from "@/lib/auth/auth";
import type { User } from "@/lib/auth/auth";
import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";
import { asBearer } from "@/lib/testing/headers";

vi.mock("next/headers");

const TEST_PASSWORD = "securepass123";

const signIn = async (user: Pick<User, "email">) => {
  const response = await auth.api.signInEmail({
    body: { email: user.email, password: TEST_PASSWORD },
    asResponse: true,
  });
  vi.mocked(headers).mockResolvedValue(convertSetCookieToCookie(response.headers));
};

const signUp = async (): Promise<User> => {
  const email = `${uuidv7()}@example.com`;
  const { user } = await auth.api.createUser({
    body: { name: "Other Reviewer", email, password: TEST_PASSWORD, role: "reviewer" },
  });
  const organization = await dbClient.organizations.getOrganization();
  await auth.api.addMember({
    body: { userId: user.id, role: "member", organizationId: organization!.id },
  });
  return user;
};

const TEST_PROJECT: AddProjectInputSchema = {
  projectName: "Test Project",
  projectDescription: "A test project",
  gitMainBranch: "main",
};

const VIEWPORT = {
  browser: "chromium",
  viewportWidth: 1280,
  viewportHeight: 800,
  viewportName: "desktop",
};

const createProjectAndBuild = async (admin: User, requiredReviewerCount = 1) => {
  const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
  const projectId = addResult!.projectId;
  await serverClient.projects.update({ id: projectId, patch: { requiredReviewerCount } });

  const build = await dbClient.builds.create({
    projectId,
    branch: "feature/test",
    commitSha: "a".repeat(40),
    artifactPath: "builds/seed/artifact",
    createdBy: admin.id,
    processingStatus: "success",
  });

  return { projectId, captureConfiguration: VIEWPORT, build: build! };
};

const createAwaitingDiff = async (buildId: string, viewport: typeof VIEWPORT, targetId: string) => {
  const [snapshot] = await dbClient.snapshots.createMany({
    values: [{ buildId, ...viewport, targetId }],
  });
  return dbClient.diffs.create({ snapshotId: snapshot!.id, reviewStatus: "needs_review" });
};

const createOtherOrganizationBuild = async (admin: User) => {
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

  const otherBuild = await dbClient.builds.create({
    projectId: otherProject!.id,
    branch: "main",
    commitSha: "a".repeat(40),
    artifactPath: "builds/other/artifact",
    createdBy: admin.id,
  });

  return otherBuild!;
};

describe("diffs", () => {
  describe("castVote", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.diffs.castVote({
        diffId: uuidv7(),
        vote: "approve",
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("approves the diff and finalizes the build when the last diff is approved", async ({
      admin,
    }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      const [error] = await serverClient.diffs.castVote({ diffId: diff!.id, vote: "approve" });

      expect(error).toBeNull();
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "approved" });
      expect((await dbClient.builds.findById(build.id))?.reviewStatus).toBe("approved");
    });

    test("a reject vetoes regardless of existing approvals", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 2);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      await dbClient.diffReviews.upsertVote({
        diffId: diff!.id,
        reviewerId: admin.id,
        vote: "approve",
      });

      const [error] = await serverClient.diffs.castVote({ diffId: diff!.id, vote: "reject" });

      expect(error).toBeNull();
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });
    });

    test("returns BAD_REQUEST for a diff that does not need review", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

      const [error] = await serverClient.diffs.castVote({ diffId: diff!.id, vote: "approve" });

      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("returns NOT_FOUND for a missing diff id", async ({ admin: _ }) => {
      const [error] = await serverClient.diffs.castVote({
        diffId: uuidv7(),
        vote: "approve",
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns NOT_FOUND for a diff belonging to a different organization", async ({
      admin,
    }) => {
      const otherBuild = await createOtherOrganizationBuild(admin);
      const diff = await createAwaitingDiff(otherBuild.id, VIEWPORT, "story-a");

      const [error] = await serverClient.diffs.castVote({ diffId: diff!.id, vote: "approve" });

      expect(error?.code).toBe("NOT_FOUND");
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toHaveLength(0);
    });

    test("returns FORBIDDEN for a viewer", async ({ viewer: _ }) => {
      const [error] = await serverClient.diffs.castVote({ diffId: uuidv7(), vote: "approve" });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("lets an access token that can review approve a diff", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { reviews: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.diffs.castVote({ diffId: diff!.id, vote: "approve" });

      expect(error).toBeNull();
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toEqual([
        expect.objectContaining({ reviewerId: admin.id, vote: "approve" }),
      ]);
    });

    test("returns FORBIDDEN for an access token that cannot review", async ({ admin: _ }) => {
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { builds: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.diffs.castVote({ diffId: uuidv7(), vote: "approve" });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("returns FORBIDDEN for a viewer's access token", async ({ viewer: _ }) => {
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { reviews: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.diffs.castVote({ diffId: uuidv7(), vote: "approve" });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("returns CONFLICT once a newer build lands on the branch", async ({ admin }) => {
      const { projectId, build, captureConfiguration } = await createProjectAndBuild(admin);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");
      await dbClient.builds.create({
        projectId,
        branch: build.branch,
        commitSha: "b".repeat(40),
        artifactPath: "builds/seed/newer",
        createdBy: admin.id,
      });

      const [error] = await serverClient.diffs.castVote({ diffId: diff!.id, vote: "approve" });

      expect(error).toMatchObject({
        code: "CONFLICT",
        message: "a newer build has landed on this branch",
      });
    });
  });

  describe("removeVote", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.diffs.removeVote({ diffId: uuidv7() });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("returns NOT_FOUND for a missing diff id", async ({ admin: _ }) => {
      const [error] = await serverClient.diffs.removeVote({ diffId: uuidv7() });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns NOT_FOUND for a diff belonging to a different organization", async ({
      admin,
    }) => {
      const otherBuild = await createOtherOrganizationBuild(admin);
      const diff = await createAwaitingDiff(otherBuild.id, VIEWPORT, "story-a");

      const [error] = await serverClient.diffs.removeVote({ diffId: diff!.id });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("clears the caller's vote and recomputes the review status", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      await serverClient.diffs.castVote({ diffId: diff!.id, vote: "reject" });
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });

      const [error] = await serverClient.diffs.removeVote({ diffId: diff!.id });

      expect(error).toBeNull();
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });

    test("allows a regular user to remove their own vote", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      await signIn(await signUp());
      await serverClient.diffs.castVote({ diffId: diff!.id, vote: "reject" });
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });

      const [error] = await serverClient.diffs.removeVote({ diffId: diff!.id });

      expect(error).toBeNull();
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toHaveLength(0);
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });

    test("allows an admin to remove another reviewer's vote", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      const reviewer = await signUp();
      await signIn(reviewer);
      await serverClient.diffs.castVote({ diffId: diff!.id, vote: "reject" });
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });

      await signIn(admin);
      const [error] = await serverClient.diffs.removeVote({
        diffId: diff!.id,
        reviewerId: reviewer.id,
      });

      expect(error).toBeNull();
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toHaveLength(0);
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });

    test("returns FORBIDDEN when a regular user tries to remove another reviewer's vote", async ({
      admin,
    }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      await serverClient.diffs.castVote({ diffId: diff!.id, vote: "reject" });

      await signIn(await signUp());

      const [error] = await serverClient.diffs.removeVote({
        diffId: diff!.id,
        reviewerId: admin.id,
      });

      expect(error?.code).toBe("FORBIDDEN");
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toHaveLength(1);
    });

    test("returns FORBIDDEN for a viewer", async ({ viewer: _ }) => {
      const [error] = await serverClient.diffs.removeVote({ diffId: uuidv7() });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("returns UNAUTHORIZED for an access token, even one that can review", async ({
      admin,
    }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");
      await serverClient.diffs.castVote({ diffId: diff!.id, vote: "reject" });
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { reviews: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.diffs.removeVote({ diffId: diff!.id });

      expect(error?.code).toBe("UNAUTHORIZED");
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toHaveLength(1);
    });
  });

  describe("bulkCastVote", () => {
    test("casts the caller's vote across every needs_review diff, skipping terminal ones", async ({
      admin,
    }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const awaitingDiff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");
      const [notRequiredSnapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...captureConfiguration,
            targetId: "story-b",
          },
        ],
      });
      const notRequiredDiff = await dbClient.diffs.create({
        snapshotId: notRequiredSnapshot!.id,
        reviewStatus: "not_required",
      });

      const [error] = await serverClient.diffs.bulkCastVote({ buildId: build.id, vote: "approve" });

      expect(error).toBeNull();
      expect(await dbClient.diffs.findById(awaitingDiff!.id)).toMatchObject({
        reviewStatus: "approved",
      });
      expect(await dbClient.diffs.findById(notRequiredDiff!.id)).toMatchObject({
        reviewStatus: "not_required",
      });
    });

    test("returns FORBIDDEN for a viewer", async ({ viewer: _ }) => {
      const [error] = await serverClient.diffs.bulkCastVote({ buildId: uuidv7(), vote: "approve" });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("lets an access token that can review approve every diff in a build", async ({
      admin,
    }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 1);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { reviews: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.diffs.bulkCastVote({ buildId: build.id, vote: "approve" });

      expect(error).toBeNull();
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "approved" });
    });

    test("returns FORBIDDEN for an access token that cannot review", async ({ admin: _ }) => {
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error] = await serverClient.diffs.bulkCastVote({ buildId: uuidv7(), vote: "approve" });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("returns FORBIDDEN for a viewer's access token", async ({ viewer: _ }) => {
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { reviews: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.diffs.bulkCastVote({ buildId: uuidv7(), vote: "approve" });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("returns NOT_FOUND for a missing build id", async ({ admin: _ }) => {
      const [error] = await serverClient.diffs.bulkCastVote({ buildId: uuidv7(), vote: "approve" });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns NOT_FOUND for a build belonging to a different organization", async ({
      admin,
    }) => {
      const otherBuild = await createOtherOrganizationBuild(admin);
      const diff = await createAwaitingDiff(otherBuild.id, VIEWPORT, "story-a");

      const [error] = await serverClient.diffs.bulkCastVote({
        buildId: otherBuild.id,
        vote: "approve",
      });

      expect(error?.code).toBe("NOT_FOUND");
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toHaveLength(0);
    });

    test("returns CONFLICT while the build is still running", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin);
      await dbClient.builds.updateProcessingStatus(build.id, "processing");
      const awaitingDiff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      const [error] = await serverClient.diffs.bulkCastVote({ buildId: build.id, vote: "approve" });

      expect(error).toMatchObject({ code: "CONFLICT", message: "this build is still running" });
      expect(await dbClient.diffs.findById(awaitingDiff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });
  });

  describe("getOne", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.diffs.getOne({ snapshotId: uuidv7() });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("returns NOT_FOUND for a missing snapshot id", async ({ admin: _ }) => {
      const [error] = await serverClient.diffs.getOne({ snapshotId: uuidv7() });
      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should let a personal access token read a diff", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error, result] = await serverClient.diffs.getOne({ snapshotId: diff!.snapshotId });

      expect(error).toBeNull();
      expect(result?.diff).toMatchObject({ id: diff!.id });
    });

    test("returns NOT_FOUND for a snapshot belonging to a different organization", async ({
      admin,
    }) => {
      const otherBuild = await createOtherOrganizationBuild(admin);
      const diff = await createAwaitingDiff(otherBuild.id, VIEWPORT, "story-a");

      const [error] = await serverClient.diffs.getOne({ snapshotId: diff!.snapshotId });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns the diff for a snapshot", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      const [error, result] = await serverClient.diffs.getOne({ snapshotId: diff!.snapshotId });

      expect(error).toBeNull();
      expect(result?.diff).toMatchObject({ id: diff!.id, reviewStatus: "needs_review" });
    });

    test("returns null when the snapshot has no diff yet", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...captureConfiguration, targetId: "a" }],
      });

      const [error, result] = await serverClient.diffs.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.diff).toBeNull();
    });
  });

  describe("listReviews", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.diffs.listReviews({ snapshotId: uuidv7() });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("returns NOT_FOUND for a missing snapshot id", async ({ admin: _ }) => {
      const [error] = await serverClient.diffs.listReviews({ snapshotId: uuidv7() });
      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should let a personal access token list a diff's reviews", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 2);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");
      await dbClient.diffReviews.upsertVote({
        diffId: diff!.id,
        reviewerId: admin.id,
        vote: "approve",
      });
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error, result] = await serverClient.diffs.listReviews({
        snapshotId: diff!.snapshotId,
      });

      expect(error).toBeNull();
      expect(result?.requiredReviewerCount).toBe(2);
      expect(result?.reviews).toEqual([
        expect.objectContaining({ reviewerId: admin.id, vote: "approve" }),
      ]);
    });

    test("returns the reviewers and required reviewer count for a reviewed snapshot", async ({
      admin,
    }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin, 2);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");
      await dbClient.diffReviews.upsertVote({
        diffId: diff!.id,
        reviewerId: admin.id,
        vote: "approve",
      });

      const [error, result] = await serverClient.diffs.listReviews({
        snapshotId: diff!.snapshotId,
      });

      expect(error).toBeNull();
      expect(result?.requiredReviewerCount).toBe(2);
      expect(result?.reviews).toEqual([
        expect.objectContaining({ reviewerId: admin.id, name: admin.name, vote: "approve" }),
      ]);
    });

    test("returns an empty review list when nobody has voted", async ({ admin }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      const [error, result] = await serverClient.diffs.listReviews({
        snapshotId: diff!.snapshotId,
      });

      expect(error).toBeNull();
      expect(result?.reviews).toEqual([]);
    });

    test("shows a single rejected entry when the reviewer approves then rejects", async ({
      admin,
    }) => {
      const { build, captureConfiguration } = await createProjectAndBuild(admin);
      const diff = await createAwaitingDiff(build.id, captureConfiguration, "story-a");

      await serverClient.diffs.castVote({ diffId: diff!.id, vote: "approve" });
      await serverClient.diffs.castVote({ diffId: diff!.id, vote: "reject" });

      const [error, result] = await serverClient.diffs.listReviews({
        snapshotId: diff!.snapshotId,
      });

      expect(error).toBeNull();
      expect(result?.reviews).toEqual([
        expect.objectContaining({ reviewerId: admin.id, vote: "reject" }),
      ]);
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "rejected",
      });
    });
  });

  describe("projects.update", () => {
    test("can set and read back requiredReviewerCount", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const [updateError] = await serverClient.projects.update({
        id: projectId,
        patch: { requiredReviewerCount: 3 },
      });
      expect(updateError).toBeNull();

      const [, getResult] = await serverClient.projects.getOne({ projectId });
      expect(getResult?.project.requiredReviewerCount).toBe(3);
    });
  });
});
