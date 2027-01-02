import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import sharp from "sharp";
import { v7 as uuidv7 } from "uuid";
import { vi } from "vitest";

import type { AddProjectInputSchema } from "@ovr/api/contracts/projects";
import type {
  SnapshotsCursor,
  SnapshotSort,
  SnapshotSortDirection,
} from "@ovr/api/contracts/snapshots";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import type { SnapshotDbSchema } from "@ovr/db/repository/snapshots";
import {
  buildMedianCaptureDurations,
  builds,
  flakySnapshots,
  gitIntegrations,
  organization,
  projects,
  snapshots,
} from "@ovr/db/schema";
import { storage } from "@ovr/storage";

import type { User } from "@/lib/auth/auth";
import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";
import { asBearer } from "@/lib/testing/headers";

vi.mock("next/headers");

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

const createProjectAndBuild = async (admin: User, branch = "feature/test") => {
  const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
  const projectId = addResult!.projectId;

  const build = await dbClient.builds.create({
    projectId,
    branch,
    commitSha: "a".repeat(40),
    artifactPath: "builds/seed/artifact",
    createdBy: admin.id,
  });

  return { projectId, build: build! };
};

const createPng = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .png()
    .toBuffer();

const flagStory = (projectId: string, targetId: string) =>
  db.insert(flakySnapshots).values({
    projectId,
    browser: VIEWPORT.browser,
    viewportWidth: VIEWPORT.viewportWidth,
    viewportHeight: VIEWPORT.viewportHeight,
    targetId,
    sampleCount: 30,
    changeCount: 9,
    revertCount: 6,
    sameCommitMismatchCount: 0,
  });

const seedFlags = async (projectId: string, buildId: string) => {
  const [a, b, c, d] = await dbClient.snapshots.createMany({
    values: [
      { targetId: "a", targetTitle: "A", targetName: "a" },
      { targetId: "b", targetTitle: "B", targetName: "b" },
      { targetId: "c", targetTitle: "C", targetName: "c", hasUncaughtPageError: true },
      { targetId: "d", targetTitle: "D", targetName: "d", hasUncaughtPageError: true },
    ].map((story) => ({ buildId, ...VIEWPORT, ...story })),
  });
  await flagStory(projectId, "b");
  await flagStory(projectId, "d");

  return { a: a!, b: b!, c: c!, d: d! };
};

const seedRetries = async (buildId: string) => {
  const [flaked, unstable, reproduced, failed] = await dbClient.snapshots.createMany({
    values: [
      { targetId: "flaked", targetTitle: "A", targetName: "flaked" },
      { targetId: "unstable", targetTitle: "B", targetName: "unstable" },
      { targetId: "reproduced", targetTitle: "C", targetName: "reproduced" },
      { targetId: "failed", targetTitle: "D", targetName: "failed" },
    ].map((target) => ({ buildId, ...VIEWPORT, ...target })),
  });
  await dbClient.snapshotRetries.createMany({
    values: [
      { snapshotId: flaked!.id, result: "flaked" },
      { snapshotId: unstable!.id, result: "unstable" },
      { snapshotId: reproduced!.id, result: "reproduced" },
      { snapshotId: failed!.id, result: "failed" },
    ],
  });

  return { flaked: flaked!, unstable: unstable! };
};

const seedSnapshotsWithAndWithoutBaseline = async (buildId: string) => {
  const [added, changed] = await dbClient.snapshots.createMany({
    values: [
      { targetId: "added", targetTitle: "A", targetName: "added", status: "success" as const },
      { targetId: "changed", targetTitle: "B", targetName: "changed", status: "success" as const },
    ].map((story) => ({ buildId, ...VIEWPORT, ...story })),
  });
  await Promise.all([
    dbClient.diffs.create({
      snapshotId: added!.id,
      processingStatus: "success",
      reviewStatus: "needs_review",
    }),
    dbClient.diffs.create({
      snapshotId: changed!.id,
      processingStatus: "success",
      reviewStatus: "needs_review",
      pixelDiffCount: 120,
      diffPercent: 1.2,
    }),
  ]);

  return { added: added!, changed: changed! };
};

const seedSortableSnapshots = async (buildId: string) => {
  const [a, b, c, d] = await dbClient.snapshots.createMany({
    values: [
      {
        targetId: "a",
        targetTitle: "A",
        targetName: "a",
        status: "success" as const,
        captureDurationMs: 3000,
      },
      {
        targetId: "b",
        targetTitle: "B",
        targetName: "b",
        status: "error" as const,
        captureDurationMs: 1000,
      },
      { targetId: "c", targetTitle: "C", targetName: "c", status: "skipped" as const },
      {
        targetId: "d",
        targetTitle: "D",
        targetName: "d",
        status: "success" as const,
        captureDurationMs: 3000,
      },
    ].map((target) => ({ buildId, ...VIEWPORT, ...target })),
  });

  return { a: a!, b: b!, c: c!, d: d! };
};

const makeBaseline = (admin: User, projectId: string, snapshot: SnapshotDbSchema) =>
  dbClient.baselines.upsert({
    projectId,
    browser: snapshot.browser,
    viewportWidth: snapshot.viewportWidth,
    viewportHeight: snapshot.viewportHeight,
    targetId: snapshot.targetId,
    snapshotId: snapshot.id,
    approvedBy: admin.id,
  });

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

  return dbClient.builds.create({
    projectId: otherProject!.id,
    branch: "main",
    commitSha: "a".repeat(40),
    artifactPath: "builds/other/artifact",
    createdBy: admin.id,
  });
};

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

describe("snapshots", () => {
  describe("getOne", () => {
    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      const [error] = await serverClient.snapshots.getOne({
        snapshotId: uuidv7(),
      });
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("returns NOT_FOUND for a missing snapshot id", async ({ admin: _ }) => {
      const [error] = await serverClient.snapshots.getOne({
        snapshotId: uuidv7(),
      });
      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should let a personal access token read a snapshot", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a" }],
      });
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error, result] = await serverClient.snapshots.getOne({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshot.id).toBe(snapshot!.id);
    });

    test("returns whether the snapshot had a baseline to compare against", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const { added, changed } = await seedSnapshotsWithAndWithoutBaseline(build.id);

      const [[, addedResult], [, changedResult]] = await Promise.all([
        serverClient.snapshots.getOne({ snapshotId: added.id }),
        serverClient.snapshots.getOne({ snapshotId: changed.id }),
      ]);

      expect(addedResult?.snapshot.isNew).toBe(true);
      expect(changedResult?.snapshot.isNew).toBe(false);
    });

    test("returns the device scale factor the snapshot was captured at", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a", deviceScaleFactor: 2 }],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot.deviceScaleFactor).toBe(2);
    });

    test("returns a link to the snapshot's code at the build's commit", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      await db.insert(gitIntegrations).values({
        projectId,
        provider: "github",
        repoIdentifier: "acme/web",
      });
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            targetFile: "src/Button.stories.tsx",
          },
        ],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot.fileUrl).toBe(
        `https://github.com/acme/web/blob/${"a".repeat(40)}/src/Button.stories.tsx`,
      );
    });

    test("returns no link to the snapshot's code when the project has no git integration", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            targetFile: "src/Button.stories.tsx",
          },
        ],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot.fileUrl).toBeNull();
    });

    test("returns the recorded pixel size of the snapshot's image", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            status: "success",
            imagePath: `snapshots/${uuidv7()}.png`,
            imageWidth: 2560,
            imageHeight: 1600,
          },
        ],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot).toMatchObject({ imageWidth: 2560, imageHeight: 1600 });
    });

    test("reads and saves the pixel size of an image captured before sizes were recorded", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const imagePath = `snapshots/${uuidv7()}.png`;
      await storage.uploadFile(imagePath, await createPng(750, 1334), "image/png");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, ...VIEWPORT, targetId: "story-a", status: "success", imagePath },
        ],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot).toMatchObject({ imageWidth: 750, imageHeight: 1334 });
      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({
        imageWidth: 750,
        imageHeight: 1334,
      });
    });

    test("reads the pixel size of an older image with a color profile before its pixels", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const imagePath = `snapshots/${uuidv7()}.png`;
      const png = await sharp({
        create: { width: 1170, height: 2532, channels: 3, background: "#ffffff" },
      })
        .withIccProfile("srgb")
        .png()
        .toBuffer();
      await storage.uploadFile(imagePath, png, "image/png");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, ...VIEWPORT, targetId: "story-a", status: "success", imagePath },
        ],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot).toMatchObject({ imageWidth: 1170, imageHeight: 2532 });
    });

    test("returns no pixel size when the snapshot's image isn't a PNG", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const imagePath = `snapshots/${uuidv7()}.png`;
      await storage.uploadFile(imagePath, Buffer.from("not an image at all"), "image/png");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, ...VIEWPORT, targetId: "story-a", status: "success", imagePath },
        ],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot).toMatchObject({ imageWidth: null, imageHeight: null });
    });

    test("returns no pixel size when the snapshot's image is missing from storage", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            status: "success",
            imagePath: `snapshots/${uuidv7()}.png`,
          },
        ],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot).toMatchObject({ imageWidth: null, imageHeight: null });
    });

    test("returns NOT_FOUND for a snapshot belonging to a different organization", async ({
      admin,
    }) => {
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

      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: otherBuild!.id,
            ...VIEWPORT,
            targetId: "story-a",
          },
        ],
      });

      const [error] = await serverClient.snapshots.getOne({
        snapshotId: snapshot!.id,
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns the snapshot with its browser and viewport, and error logs", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            targetTitle: "Story",
            targetName: "A",
            status: "success",
            imagePath: "projects/p/builds/b/snapshots/s.png",
            hasRenderError: true,
          },
        ],
      });

      await dbClient.snapshotLogs.createMany({
        values: [
          {
            snapshotId: snapshot!.id,
            level: "error",
            message: "target failed to render",
          },
        ],
      });

      const [error, result] = await serverClient.snapshots.getOne({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshot).toMatchObject({
        id: snapshot!.id,
        targetName: "A",
        targetTitle: "Story",
        imagePath: "projects/p/builds/b/snapshots/s.png",
        browser: VIEWPORT.browser,
        viewportWidth: VIEWPORT.viewportWidth,
        viewportHeight: VIEWPORT.viewportHeight,
        status: "error",
      });
      expect(result?.snapshot.errorLogs).toMatchObject([
        { level: "error", message: "target failed to render" },
      ]);
    });

    test("returns an 'unchanged' status for a captured snapshot whose diff had no pixel changes", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            status: "success",
            imagePath: "projects/p/builds/b/snapshots/s.png",
          },
        ],
      });

      await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        processingStatus: "success",
        reviewStatus: "unchanged",
        pixelDiffCount: 0,
        diffPercent: 0,
      });

      const [error, result] = await serverClient.snapshots.getOne({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshot.status).toBe("unchanged");
    });

    test("returns a 'skipped' status for a story that was never captured", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a", status: "skipped" }],
      });

      const [error, result] = await serverClient.snapshots.getOne({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshot.status).toBe("skipped");
      expect(result?.snapshot.imagePath).toBeNull();
    });

    test("returns an 'auto_approved' status for a captured snapshot whose diff exceeded the threshold", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            status: "success",
            imagePath: "projects/p/builds/b/snapshots/s.png",
          },
        ],
      });

      await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        processingStatus: "success",
        reviewStatus: "auto_approved",
        pixelDiffCount: 512,
        diffPercent: 5,
      });

      const [error, result] = await serverClient.snapshots.getOne({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshot.status).toBe("auto_approved");
    });

    test("returns an 'unchanged' status for a captured snapshot whose diff changed within the threshold", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            status: "success",
            imagePath: "projects/p/builds/b/snapshots/s.png",
          },
        ],
      });

      await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        processingStatus: "success",
        reviewStatus: "unchanged",
        pixelDiffCount: 512,
        diffPercent: 0.01,
      });

      const [error, result] = await serverClient.snapshots.getOne({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshot.status).toBe("unchanged");
    });

    test("reports a snapshot awaiting review as reviewable until a newer build lands on its branch", async ({
      admin,
    }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a", status: "success" }],
      });
      await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      const [, before] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });
      expect(before?.snapshot.isReviewable).toBe(true);

      await dbClient.builds.create({
        projectId,
        branch: build.branch,
        commitSha: "b".repeat(40),
        artifactPath: "builds/seed/newer",
        createdBy: admin.id,
      });

      const [, after] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });
      expect(after?.snapshot.isReviewable).toBe(false);
    });

    test("reports a snapshot as flaky when its story has been flagged", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a" }],
      });
      await db.insert(flakySnapshots).values({
        projectId,
        browser: VIEWPORT.browser,
        viewportWidth: VIEWPORT.viewportWidth,
        viewportHeight: VIEWPORT.viewportHeight,
        targetId: "story-a",
        sampleCount: 30,
        changeCount: 9,
        revertCount: 6,
        sameCommitMismatchCount: 0,
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot.isFlaky).toBe(true);
      expect(result?.snapshot.flags).toEqual([
        {
          flag: "flaky",
          detection: {
            sampleCount: 30,
            changeCount: 9,
            revertCount: 6,
            sameCommitMismatchCount: 0,
          },
          retry: null,
          matchesEarlierVariant: false,
        },
      ]);
    });

    test("should report a snapshot that flaked as flaky", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const { flaked } = await seedRetries(build.id);

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: flaked.id });

      expect(error).toBeNull();
      expect(result?.snapshot.isFlaky).toBe(true);
      expect(result?.snapshot.flags).toEqual([
        {
          flag: "flaky",
          detection: null,
          retry: { result: "flaked" },
          matchesEarlierVariant: false,
        },
      ]);
    });

    test("reports a snapshot as not flaky when its story has not been flagged", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a" }],
      });

      const [error, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(error).toBeNull();
      expect(result?.snapshot.isFlaky).toBe(false);
      expect(result?.snapshot.flags).toEqual([]);
    });

    test("reports a snapshot without a diff as not reviewable", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a" }],
      });

      const [, result] = await serverClient.snapshots.getOne({ snapshotId: snapshot!.id });

      expect(result?.snapshot.isReviewable).toBe(false);
    });
  });

  describe("getBaseline", () => {
    const createBaseline = async (
      admin: User,
      projectId: string,
      buildId: string,
      targetId: string,
    ) => {
      const [baselineSnapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId,
            ...VIEWPORT,
            targetId,
            status: "success",
            imagePath: "projects/p/builds/b/snapshots/baseline.png",
            imageWidth: 1280,
            imageHeight: 800,
          },
        ],
      });

      await dbClient.baselines.upsert({
        projectId,
        snapshotId: baselineSnapshot!.id,
        browser: VIEWPORT.browser,
        viewportWidth: VIEWPORT.viewportWidth,
        viewportHeight: VIEWPORT.viewportHeight,
        targetId,
        approvedBy: admin.id,
      });

      return baselineSnapshot!;
    };

    const createLaterBuild = (projectId: string, admin: User) =>
      dbClient.builds.create({
        projectId,
        branch: "feature/test",
        commitSha: "b".repeat(40),
        artifactPath: "builds/seed/later",
        createdBy: admin.id,
        createdAt: new Date(Date.now() + 60_000).toISOString(),
      });

    test("returns NOT_FOUND for a missing snapshot id", async ({ admin: _ }) => {
      const [error] = await serverClient.snapshots.getBaseline({ snapshotId: uuidv7() });
      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns the baseline the snapshot's diff was compared against", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const baselineSnapshot = await createBaseline(admin, projectId, build.id, "story-a");
      const laterBuild = await createLaterBuild(projectId, admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: laterBuild!.id, ...VIEWPORT, targetId: "story-a", status: "success" }],
      });
      await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        baselineSnapshotId: baselineSnapshot.id,
        processingStatus: "success",
        reviewStatus: "unchanged",
      });

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toEqual({
        imagePath: "projects/p/builds/b/snapshots/baseline.png",
        imageWidth: 1280,
        imageHeight: 800,
        deviceScaleFactor: 1,
        commitSha: "a".repeat(40),
        commitUrl: null,
      });
    });

    test("returns the baseline a skipped snapshot recorded, even after main moves on", async ({
      admin,
    }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const kept = await createBaseline(admin, projectId, build.id, "story-a");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            status: "skipped",
            baselineSnapshotId: kept.id,
          },
        ],
      });
      const laterBuild = await createLaterBuild(projectId, admin);
      const [newer] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: laterBuild!.id,
            ...VIEWPORT,
            targetId: "story-a",
            status: "success",
            imagePath: "projects/p/builds/b/snapshots/newer.png",
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId,
        snapshotId: newer!.id,
        ...VIEWPORT,
        targetId: "story-a",
        approvedBy: admin.id,
      });

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toMatchObject({
        imagePath: "projects/p/builds/b/snapshots/baseline.png",
      });
    });

    test("returns the baseline an errored snapshot had, even after main moves on", async ({
      admin,
    }) => {
      const { projectId, build: baselineBuild } = await createProjectAndBuild(admin, "main");
      const kept = await createBaseline(admin, projectId, baselineBuild.id, "story-a");
      const failedBuild = await createLaterBuild(projectId, admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: failedBuild!.id,
            ...VIEWPORT,
            targetId: "story-a",
            status: "error",
            errorMessage: "Story threw",
            baselineSnapshotId: kept.id,
          },
        ],
      });
      await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        processingStatus: "error",
      });

      const [, before] = await serverClient.snapshots.getBaseline({ snapshotId: snapshot!.id });
      expect(before?.baseline).toMatchObject({ commitSha: "a".repeat(40) });

      const newerBuild = await dbClient.builds.create({
        projectId,
        branch: "main",
        commitSha: "c".repeat(40),
        artifactPath: "builds/seed/newer",
        createdBy: admin.id,
        createdAt: new Date(Date.now() + 120_000).toISOString(),
      });
      await createBaseline(admin, projectId, newerBuild!.id, "story-a");

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toMatchObject({ commitSha: "a".repeat(40) });
    });

    test("returns the project baseline for a skipped snapshot with no diff", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      await createBaseline(admin, projectId, build.id, "story-a");
      const laterBuild = await createLaterBuild(projectId, admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: laterBuild!.id, ...VIEWPORT, targetId: "story-a", status: "skipped" }],
      });

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toEqual({
        imagePath: "projects/p/builds/b/snapshots/baseline.png",
        imageWidth: 1280,
        imageHeight: 800,
        deviceScaleFactor: 1,
        commitSha: "a".repeat(40),
        commitUrl: null,
      });
    });

    test("returns main's baseline at the merge base for a skipped snapshot on a branch", async ({
      admin,
    }) => {
      const { projectId, build: mergeBaseBuild } = await createProjectAndBuild(admin);
      const [atMergeBase] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mergeBaseBuild.id,
            ...VIEWPORT,
            targetId: "target-a",
            status: "success",
            imagePath: "projects/p/builds/b/snapshots/at-merge-base.png",
          },
        ],
      });
      const laterMainBuild = await dbClient.builds.create({
        projectId,
        branch: "main",
        commitSha: "c".repeat(40),
        artifactPath: "builds/seed/main",
        createdBy: admin.id,
        createdAt: new Date(Date.now() + 30_000).toISOString(),
      });
      await createBaseline(admin, projectId, laterMainBuild!.id, "target-a");
      await dbClient.baselineRevisions.create({
        projectId,
        browser: VIEWPORT.browser,
        viewportWidth: VIEWPORT.viewportWidth,
        viewportHeight: VIEWPORT.viewportHeight,
        targetId: "target-a",
        buildId: laterMainBuild!.id,
        previousSnapshotId: atMergeBase!.id,
        replacedExisting: true,
        createdAt: laterMainBuild!.createdAt,
      });
      const branchBuild = await dbClient.builds.create({
        projectId,
        branch: "feature/test",
        commitSha: "b".repeat(40),
        baseBuildId: mergeBaseBuild.id,
        artifactPath: "builds/seed/later",
        createdBy: admin.id,
        createdAt: new Date(Date.now() + 60_000).toISOString(),
      });
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          { buildId: branchBuild!.id, ...VIEWPORT, targetId: "target-a", status: "skipped" },
        ],
      });

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toMatchObject({
        imagePath: "projects/p/builds/b/snapshots/at-merge-base.png",
      });
    });

    test("returns no baseline for a snapshot that the parent build doesn't have", async ({
      admin,
    }) => {
      const { projectId, build: mainBuild } = await createProjectAndBuild(admin);
      await createBaseline(admin, projectId, mainBuild.id, "target-a");
      const build = await dbClient.builds.create({
        projectId,
        branch: "feature/b",
        commitSha: "b".repeat(40),
        artifactPath: "builds/b/artifact",
        createdBy: admin.id,
        createdAt: new Date(Date.now() + 60_000).toISOString(),
      });
      await dbClient.stackedBuilds.create({
        buildId: build!.id,
        baseBranch: "feature/a",
        status: "resolved",
      });
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build!.id, ...VIEWPORT, targetId: "target-a", status: "success" }],
      });

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toBeNull();
    });

    test("reads and saves the pixel size of a baseline captured before sizes were recorded", async ({
      admin,
    }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const imagePath = `snapshots/${uuidv7()}.png`;
      await storage.uploadFile(imagePath, await createPng(1280, 995), "image/png");
      const [baselineSnapshot] = await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, ...VIEWPORT, targetId: "story-a", status: "success", imagePath },
        ],
      });
      await dbClient.baselines.upsert({
        projectId,
        snapshotId: baselineSnapshot!.id,
        ...VIEWPORT,
        targetId: "story-a",
        approvedBy: admin.id,
      });
      const laterBuild = await createLaterBuild(projectId, admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: laterBuild!.id, ...VIEWPORT, targetId: "story-a", status: "skipped" }],
      });

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toMatchObject({ imageWidth: 1280, imageHeight: 995 });
      expect(await dbClient.snapshots.findById(baselineSnapshot!.id)).toMatchObject({
        imageWidth: 1280,
        imageHeight: 995,
      });
    });

    test("returns null when the snapshot is itself the baseline", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const baselineSnapshot = await createBaseline(admin, projectId, build.id, "story-a");

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: baselineSnapshot.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toBeNull();
    });

    test("returns null when the project baseline was set by a newer build", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const laterBuild = await createLaterBuild(projectId, admin);
      await createBaseline(admin, projectId, laterBuild!.id, "story-a");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a", status: "skipped" }],
      });

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toBeNull();
    });

    test("returns null when there is no baseline for the story", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a", status: "skipped" }],
      });

      const [error, result] = await serverClient.snapshots.getBaseline({
        snapshotId: snapshot!.id,
      });

      expect(error).toBeNull();
      expect(result?.baseline).toBeNull();
    });
  });

  describe("list", () => {
    test("returns the image of the baseline each snapshot recorded", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const [baseline] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "baseline",
            targetTitle: "Baseline",
            targetName: "Default",
            status: "success",
            imagePath: "projects/p/builds/b/snapshots/baseline.png",
          },
        ],
      });
      await dbClient.snapshots.createMany({
        values: [
          { targetId: "kept", baselineSnapshotId: baseline!.id },
          { targetId: "none", baselineSnapshotId: null },
        ].map((snapshot) => ({
          ...snapshot,
          ...VIEWPORT,
          buildId: build.id,
          targetTitle: snapshot.targetId,
          targetName: "Default",
          status: "skipped" as const,
        })),
      });

      const [error, result] = await serverClient.snapshots.list({
        buildId: build.id,
        sort: "name",
      });

      expect(error).toBeNull();
      expect(
        Object.fromEntries(
          result!.snapshots.map((snapshot) => [snapshot.targetId, snapshot.baselineImagePath]),
        ),
      ).toEqual({ baseline: null, kept: "projects/p/builds/b/snapshots/baseline.png", none: null });
    });

    test("lists each project's current baselines alphabetically when no build is given", async ({
      admin,
    }) => {
      const { projectId, build } = await createProjectAndBuild(admin, "main");
      const { projectId: otherProjectId, build: otherBuild } = await createProjectAndBuild(
        admin,
        "main",
      );
      const seeded = await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, targetTitle: "Tabs" },
          { buildId: otherBuild.id, targetTitle: "Card" },
          { buildId: build.id, targetTitle: "Badge" },
        ].map((target) => ({
          ...target,
          ...VIEWPORT,
          targetId: target.targetTitle.toLowerCase(),
          targetName: "Default",
        })),
      });
      for (const snapshot of seeded) {
        await makeBaseline(
          admin,
          snapshot.buildId === build.id ? projectId : otherProjectId,
          snapshot,
        );
      }

      const [error, result] = await serverClient.snapshots.list({ sort: "name" });

      expect(error).toBeNull();
      expect(result?.total).toBe(3);
      expect(
        result?.snapshots.map(({ targetTitle, buildId, project }) => ({
          targetTitle,
          buildId,
          projectId: project.id,
        })),
      ).toEqual([
        { targetTitle: "Badge", buildId: build.id, projectId },
        { targetTitle: "Card", buildId: otherBuild.id, projectId: otherProjectId },
        { targetTitle: "Tabs", buildId: build.id, projectId },
      ]);
    });

    test("leaves out snapshots on newer and in-flight builds", async ({ admin }) => {
      const { projectId, build: baselineMain } = await createProjectAndBuild(admin, "main");
      const createBuild = async (branch: string) =>
        (await dbClient.builds.create({
          projectId,
          branch,
          commitSha: "b".repeat(40),
          artifactPath: "builds/seed/artifact",
          createdBy: admin.id,
        }))!;
      const latestMain = await createBuild("main");
      const featureBuild = await createBuild("feature/cards");
      const seed = (buildId: string, viewport = VIEWPORT) =>
        dbClient.snapshots.createMany({
          values: [
            { buildId, ...viewport, targetId: "card", targetTitle: "Card", targetName: "Default" },
          ],
        });
      const [baselineCard] = await seed(baselineMain.id);
      await seed(latestMain.id, { ...VIEWPORT, browser: "firefox", viewportName: "firefox" });
      const [featureCard] = await seed(featureBuild.id);
      await dbClient.snapshots.updateStatus(featureCard!.id, "processing");
      await makeBaseline(admin, projectId, baselineCard!);

      const [listError, listed] = await serverClient.snapshots.list({ sort: "name" });
      const [, browsers] = await serverClient.snapshots.listBrowsers({});
      const [, viewports] = await serverClient.snapshots.listViewports({});

      expect(listError).toBeNull();
      expect(listed?.snapshots.map(({ id }) => id)).toEqual([baselineCard!.id]);
      expect(listed?.total).toBe(1);
      expect(browsers?.browsers).toEqual([VIEWPORT.browser]);
      expect(viewports?.viewports).toEqual([VIEWPORT.viewportName]);
    });

    test("filters current baselines by project, together with the other filters", async ({
      admin,
    }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const { projectId: otherProjectId, build: otherBuild } = await createProjectAndBuild(admin);
      const [chart, card, otherChart] = await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, targetId: "chart", targetTitle: "Chart" },
          { buildId: build.id, targetId: "card", targetTitle: "Card" },
          { buildId: otherBuild.id, targetId: "chart", targetTitle: "Chart" },
        ].map((target) => ({ ...target, ...VIEWPORT, targetName: "Default" })),
      });
      await makeBaseline(admin, projectId, chart!);
      await makeBaseline(admin, projectId, card!);
      await makeBaseline(admin, otherProjectId, otherChart!);
      await flagStory(projectId, "chart");
      await flagStory(otherProjectId, "chart");

      const [error, result] = await serverClient.snapshots.list({
        projectIds: [projectId],
        flags: ["flaky"],
        sort: "name",
      });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ id }) => id)).toEqual([chart!.id]);
      expect(result?.total).toBe(1);
    });

    test("does not list another organization's snapshots when no build is given", async ({
      admin,
    }) => {
      const otherBuild = await createOtherOrganizationBuild(admin);
      await dbClient.snapshots.createMany({
        values: [{ buildId: otherBuild!.id, ...VIEWPORT, targetId: "secret" }],
      });

      const [error, result] = await serverClient.snapshots.list({});

      expect(error).toBeNull();
      expect(result).toEqual({ snapshots: [], total: 0, nextCursor: null });
    });

    test("returns NOT_FOUND for a build belonging to a different organization", async ({
      admin,
    }) => {
      const otherBuild = await createOtherOrganizationBuild(admin);

      const [error] = await serverClient.snapshots.list({ buildId: otherBuild!.id });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should let a personal access token list a build's snapshots", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            targetTitle: "Story A",
            targetName: "story-a",
          },
        ],
      });
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error, result] = await serverClient.snapshots.list({ buildId: build.id });

      expect(error).toBeNull();
      expect(result?.snapshots).toHaveLength(1);
    });

    test("returns each snapshot's processing time and duration, or null if it hasn't finished", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const [finished] = await dbClient.snapshots.createMany({
        values: ["story-a", "story-b"].map((targetId) => ({
          buildId: build.id,
          ...VIEWPORT,
          targetId,
          targetTitle: targetId,
          targetName: targetId,
        })),
      });
      await db
        .update(snapshots)
        .set({
          startedAt: "2026-01-01 00:00:00",
          completedAt: "2026-01-01 00:00:02.500",
          captureDurationMs: 1800,
        })
        .where(eq(snapshots.id, finished!.id));

      const [error, result] = await serverClient.snapshots.list({ buildId: build.id });

      expect(error).toBeNull();
      expect(
        result?.snapshots.map(({ id, processingMs, captureDurationMs }) => ({
          id,
          processingMs,
          captureDurationMs,
        })),
      ).toEqual(
        expect.arrayContaining([
          { id: finished!.id, processingMs: 2500, captureDurationMs: 1800 },
          { id: expect.any(String), processingMs: null, captureDurationMs: null },
        ]),
      );
    });

    test("marks only the snapshots of stories flagged as flaky in the build's own project", async ({
      admin,
    }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const { projectId: otherProjectId } = await createProjectAndBuild(admin);
      await dbClient.snapshots.createMany({
        values: ["story-a", "story-b", "story-c"].map((targetId) => ({
          buildId: build.id,
          ...VIEWPORT,
          targetId,
          targetTitle: targetId,
          targetName: targetId,
        })),
      });
      const flag = {
        browser: VIEWPORT.browser,
        viewportWidth: VIEWPORT.viewportWidth,
        viewportHeight: VIEWPORT.viewportHeight,
        sampleCount: 12,
        changeCount: 11,
        revertCount: 0,
        sameCommitMismatchCount: 0,
      };
      await db.insert(flakySnapshots).values([
        { ...flag, projectId, targetId: "story-a" },
        { ...flag, projectId: otherProjectId, targetId: "story-b" },
      ]);

      const [error, result] = await serverClient.snapshots.list({ buildId: build.id });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ targetId, isFlaky }) => ({ targetId, isFlaky }))).toEqual(
        expect.arrayContaining([
          { targetId: "story-a", isFlaky: true },
          { targetId: "story-b", isFlaky: false },
          { targetId: "story-c", isFlaky: false },
        ]),
      );
    });

    test("maps diffs to 'needs_review' or 'rejected' based on their review status", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);

      const [needsReviewSnapshot, rejectedSnapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-a",
            targetTitle: "Story A",
            targetName: "story-a",
            status: "success",
          },
          {
            buildId: build.id,
            ...VIEWPORT,
            targetId: "story-b",
            targetTitle: "Story B",
            targetName: "story-b",
            status: "success",
          },
        ],
      });
      await dbClient.diffs.create({
        snapshotId: needsReviewSnapshot!.id,
        processingStatus: "success",
        reviewStatus: "needs_review",
      });
      await dbClient.diffs.create({
        snapshotId: rejectedSnapshot!.id,
        processingStatus: "success",
        reviewStatus: "rejected",
      });

      const [error, result] = await serverClient.snapshots.list({ buildId: build.id });

      expect(error).toBeNull();
      expect(result?.snapshots).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ targetId: "story-a", status: "needs_review" }),
          expect.objectContaining({ targetId: "story-b", status: "rejected" }),
        ]),
      );
    });

    test("filters by status", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);

      await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, ...VIEWPORT, targetId: "a", targetTitle: "A", targetName: "a" },
          { buildId: build.id, ...VIEWPORT, targetId: "b", targetTitle: "B", targetName: "b" },
          { buildId: build.id, ...VIEWPORT, targetId: "c", targetTitle: "C", targetName: "c" },
        ],
      });

      const [error, result] = await serverClient.snapshots.list({
        buildId: build.id,
        statuses: ["queued"],
      });

      expect(error).toBeNull();
      expect(result?.total).toBe(3);
      expect(result?.snapshots).toHaveLength(3);
    });

    test("filters by flag", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      await seedFlags(projectId, build.id);

      const [[flakyError, flaky], [eitherError, either]] = await Promise.all([
        serverClient.snapshots.list({ buildId: build.id, flags: ["flaky"] }),
        serverClient.snapshots.list({ buildId: build.id, flags: ["flaky", "warning"] }),
      ]);

      expect(flakyError).toBeNull();
      expect(flaky?.total).toBe(2);
      expect(flaky?.snapshots.map((snapshot) => snapshot.targetId)).toEqual(["b", "d"]);
      expect(eitherError).toBeNull();
      expect(either?.total).toBe(3);
      expect(either?.snapshots.map((snapshot) => snapshot.targetId)).toEqual(["b", "c", "d"]);
    });

    test("should filter by the flaky flag of a retried snapshot", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const { flaked, unstable } = await seedRetries(build.id);

      const [error, result] = await serverClient.snapshots.list({
        buildId: build.id,
        flags: ["flaky"],
        sort: "name",
      });

      expect(error).toBeNull();
      expect(result?.snapshots).toEqual([
        expect.objectContaining({ id: flaked.id, flags: ["flaky"] }),
        expect.objectContaining({ id: unstable.id, flags: ["flaky"] }),
      ]);
    });

    test("lists each snapshot's flags", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      await seedFlags(projectId, build.id);

      const [error, result] = await serverClient.snapshots.list({ buildId: build.id });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ targetId, flags }) => ({ targetId, flags }))).toEqual(
        expect.arrayContaining([
          { targetId: "a", flags: [] },
          { targetId: "b", flags: ["flaky"] },
          { targetId: "c", flags: ["warning"] },
          { targetId: "d", flags: ["flaky", "warning"] },
        ]),
      );
    });

    test("flags and filters snapshots that had no baseline to compare against as new", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      await seedSnapshotsWithAndWithoutBaseline(build.id);

      const [[listError, listed], [filterError, filtered]] = await Promise.all([
        serverClient.snapshots.list({ buildId: build.id }),
        serverClient.snapshots.list({ buildId: build.id, flags: ["new"] }),
      ]);

      expect(listError).toBeNull();
      expect(
        Object.fromEntries(listed!.snapshots.map(({ targetId, flags }) => [targetId, flags])),
      ).toEqual({ added: ["new"], changed: [] });
      expect(filterError).toBeNull();
      expect(filtered?.snapshots.map((snapshot) => snapshot.targetId)).toEqual(["added"]);
    });

    test("pages through every snapshot exactly once", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);

      await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, ...VIEWPORT, targetId: "a", targetTitle: "A", targetName: "a" },
          { buildId: build.id, ...VIEWPORT, targetId: "b", targetTitle: "B", targetName: "b" },
          { buildId: build.id, ...VIEWPORT, targetId: "c", targetTitle: "C", targetName: "c" },
        ],
      });

      const [firstError, firstPage] = await serverClient.snapshots.list({
        buildId: build.id,
        limit: 2,
      });

      expect(firstError).toBeNull();
      expect(firstPage?.total).toBe(3);
      expect(firstPage?.snapshots).toHaveLength(2);
      expect(firstPage?.nextCursor).not.toBeNull();

      const [secondError, secondPage] = await serverClient.snapshots.list({
        buildId: build.id,
        limit: 2,
        cursor: firstPage?.nextCursor ?? undefined,
      });

      expect(secondError).toBeNull();
      expect(secondPage?.snapshots).toHaveLength(1);
      expect(secondPage?.nextCursor).toBeNull();

      const seen = [...firstPage!.snapshots, ...secondPage!.snapshots].map(
        (snapshot) => snapshot.targetId,
      );
      expect(seen).toEqual(["a", "b", "c"]);
    });

    test("orders by target title", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);

      await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, ...VIEWPORT, targetId: "a", targetTitle: "B", targetName: "a" },
          { buildId: build.id, ...VIEWPORT, targetId: "b", targetTitle: "A", targetName: "b" },
        ],
      });

      const [error, result] = await serverClient.snapshots.list({ buildId: build.id });

      expect(error).toBeNull();
      expect(result?.snapshots.map((snapshot) => snapshot.targetId)).toEqual(["b", "a"]);
    });

    type SortInput = { sort: SnapshotSort; sortDirection: SnapshotSortDirection };

    const listPageByPage = async (
      buildId: string,
      sortInput: SortInput,
      cursor?: SnapshotsCursor,
    ): Promise<string[]> => {
      const [error, page] = await serverClient.snapshots.list({
        buildId,
        ...sortInput,
        limit: 1,
        cursor,
      });
      expect(error).toBeNull();

      const targetIds = page!.snapshots.map((snapshot) => snapshot.targetId);
      return page!.nextCursor
        ? [...targetIds, ...(await listPageByPage(buildId, sortInput, page!.nextCursor))]
        : targetIds;
    };

    test("reverses the statuses but keeps each one in name order when sorted by status descending", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      await seedSortableSnapshots(build.id);

      expect(await listPageByPage(build.id, { sort: "status", sortDirection: "asc" })).toEqual([
        "b",
        "c",
        "a",
        "d",
      ]);
      expect(await listPageByPage(build.id, { sort: "status", sortDirection: "desc" })).toEqual([
        "a",
        "d",
        "c",
        "b",
      ]);
    });

    test("sorts by name in either direction", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await seedSortableSnapshots(build.id);

      expect(await listPageByPage(build.id, { sort: "name", sortDirection: "asc" })).toEqual([
        "a",
        "b",
        "c",
        "d",
      ]);
      expect(await listPageByPage(build.id, { sort: "name", sortDirection: "desc" })).toEqual([
        "d",
        "c",
        "b",
        "a",
      ]);
    });

    test("sorts by duration with snapshots that have none last in either direction", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      await seedSortableSnapshots(build.id);

      expect(await listPageByPage(build.id, { sort: "duration", sortDirection: "asc" })).toEqual([
        "b",
        "a",
        "d",
        "c",
      ]);
      expect(await listPageByPage(build.id, { sort: "duration", sortDirection: "desc" })).toEqual([
        "a",
        "d",
        "b",
        "c",
      ]);
    });
  });

  describe("listFlaky", () => {
    const DETECTION = { windowBuilds: 30, minReverts: 2, minSamples: 2, minChangeRate: 0.5 };

    const createBuild = async (projectId: string, admin: User, branch = "main") =>
      (await dbClient.builds.create({
        projectId,
        branch,
        commitSha: uuidv7().replaceAll("-", "").padEnd(40, "0"),
        artifactPath: "builds/seed/artifact",
        createdBy: admin.id,
      }))!;

    const capture = async (
      projectId: string,
      buildId: string,
      targetId: string,
      variantId?: string,
    ) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId, ...VIEWPORT, targetId, targetTitle: targetId, targetName: "Default" }],
      });
      const id =
        variantId ??
        (await dbClient.snapshotVariants.create({
          projectId,
          browser: VIEWPORT.browser,
          viewportWidth: VIEWPORT.viewportWidth,
          viewportHeight: VIEWPORT.viewportHeight,
          targetId,
          snapshotId: snapshot!.id,
        }))!.id;
      await dbClient.snapshots.setVariant(snapshot!.id, id);

      return { snapshot: snapshot!, variantId: id };
    };

    test("lists each flaky snapshot's most recent change on the main branch", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuild(projectId, admin);
      const second = await createBuild(projectId, admin);
      const third = await createBuild(projectId, admin);
      const feature = await createBuild(projectId, admin, "feature/other");

      const original = await capture(projectId, first.id, "flaky");
      const changed = await capture(projectId, second.id, "flaky");
      await capture(projectId, third.id, "flaky", changed.variantId);
      await capture(projectId, feature.id, "flaky", original.variantId);
      const stable = await capture(projectId, first.id, "stable");
      await capture(projectId, second.id, "stable", stable.variantId);
      await capture(projectId, third.id, "stable", stable.variantId);
      await dbClient.flakySnapshots.recomputeForProject(projectId, DETECTION);

      const [error, result] = await serverClient.snapshots.listFlaky({ limit: 30 });

      expect(error).toBeNull();
      expect(result?.total).toBe(1);
      expect(result?.snapshots.map(({ id, buildId, flags }) => ({ id, buildId, flags }))).toEqual([
        { id: changed.snapshot.id, buildId: second.id, flags: ["flaky"] },
      ]);
    });

    test("pages through flaky snapshots by name", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuild(projectId, admin);
      const second = await createBuild(projectId, admin);

      const changes = await ["b", "a"].reduce<Promise<Record<string, string>>>(
        async (previous, targetId) => {
          const ids = await previous;
          await capture(projectId, first.id, targetId);
          const { snapshot } = await capture(projectId, second.id, targetId);

          return { ...ids, [targetId]: snapshot.id };
        },
        Promise.resolve({}),
      );
      await dbClient.flakySnapshots.recomputeForProject(projectId, DETECTION);

      const [, firstPage] = await serverClient.snapshots.listFlaky({ limit: 1 });
      const [, secondPage] = await serverClient.snapshots.listFlaky({
        limit: 1,
        cursor: firstPage!.nextCursor!,
      });

      expect(firstPage?.total).toBe(2);
      expect(firstPage?.snapshots.map(({ id }) => id)).toEqual([changes.a]);
      expect(secondPage?.snapshots.map(({ id }) => id)).toEqual([changes.b]);
      expect(secondPage?.nextCursor).toBeNull();
    });
  });

  describe("listSlowest", () => {
    const seedMainBuild = async (projectId: string, createdAt: string) => {
      const build = await dbClient.builds.create({
        projectId,
        branch: "main",
        commitSha: uuidv7().replaceAll("-", "").padEnd(40, "0"),
        artifactPath: "builds/seed/artifact",
        processingStatus: "success",
        createdAt,
      });

      return build!;
    };

    const seedCapture = async (
      buildId: string,
      targetId: string,
      values: Partial<typeof snapshots.$inferInsert>,
    ) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId,
            ...VIEWPORT,
            targetId,
            targetTitle: "Button",
            targetName: targetId,
            status: "success",
            ...values,
          },
        ],
      });

      return snapshot!;
    };

    test("should return UNAUTHORIZED without a session", async () => {
      const [error] = await serverClient.snapshots.listSlowest();

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should list the latest main build's snapshots from slowest to fastest", async ({
      admin,
    }) => {
      const { projectId, build: featureBuild } = await createProjectAndBuild(admin);
      const previous = await seedMainBuild(projectId, hoursAgo(2));
      const latest = await seedMainBuild(projectId, hoursAgo(1));
      await seedCapture(previous.id, "removed", { captureDurationMs: 9000 });
      await seedCapture(featureBuild.id, "slow", { captureDurationMs: 8000 });
      const fast = await seedCapture(latest.id, "fast", { captureDurationMs: 400 });
      const slow = await seedCapture(latest.id, "slow", { captureDurationMs: 3000 });

      const [error, result] = await serverClient.snapshots.listSlowest();

      expect(error).toBeNull();
      expect(result?.snapshots).toEqual([
        {
          id: slow.id,
          buildId: latest.id,
          project: { id: projectId, name: TEST_PROJECT.projectName },
          targetTitle: "Button",
          targetName: "slow",
          browser: "chromium",
          viewportWidth: 1280,
          viewportName: "desktop",
          captureDurationMs: 3000,
          recentCaptureDurationsMs: [3000],
        },
        expect.objectContaining({ id: fast.id, captureDurationMs: 400 }),
      ]);
    });

    test("should leave out snapshots that failed to render or were skipped", async ({
      admin: _,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const previous = await seedMainBuild(projectId, hoursAgo(2));
      const latest = await seedMainBuild(projectId, hoursAgo(1));
      const baseline = await seedCapture(previous.id, "skipped", { captureDurationMs: 9000 });
      await seedCapture(latest.id, "skipped", {
        status: "skipped",
        baselineSnapshotId: baseline.id,
      });
      await seedCapture(latest.id, "broken", { captureDurationMs: 30_000, hasRenderError: true });
      const healthy = await seedCapture(latest.id, "healthy", { captureDurationMs: 400 });

      const [, result] = await serverClient.snapshots.listSlowest();

      expect(result?.snapshots.map(({ id }) => id)).toEqual([healthy.id]);
    });

    test("should keep listing a project's snapshots when a later main build has none", async ({
      admin: _,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const captured = await seedMainBuild(projectId, hoursAgo(2));
      const failed = await seedMainBuild(projectId, hoursAgo(1));
      await dbClient.builds.updateProcessingStatus(failed.id, "error");
      const snapshot = await seedCapture(captured.id, "a", { captureDurationMs: 3000 });

      const [, result] = await serverClient.snapshots.listSlowest();

      expect(result?.snapshots.map(({ id }) => id)).toEqual([snapshot.id]);
    });

    test("should return each snapshot's recent durations on main, oldest first", async ({
      admin,
    }) => {
      const { projectId, build: featureBuild } = await createProjectAndBuild(admin);
      const first = await seedMainBuild(projectId, hoursAgo(3));
      const second = await seedMainBuild(projectId, hoursAgo(2));
      const third = await seedMainBuild(projectId, hoursAgo(1));
      await seedCapture(first.id, "a", { captureDurationMs: 1000 });
      await seedCapture(first.id, "a", { captureDurationMs: 100, viewportWidth: 375 });
      await seedCapture(second.id, "a", { status: "error" });
      await seedCapture(third.id, "a", { captureDurationMs: 2000 });
      await seedCapture(featureBuild.id, "a", { captureDurationMs: 9000 });

      const [, result] = await serverClient.snapshots.listSlowest();

      expect(result?.snapshots.map((snapshot) => snapshot.recentCaptureDurationsMs)).toEqual([
        [1000, 2000],
      ]);
    });

    test("should leave out other organizations", async ({ admin }) => {
      const build = await createOtherOrganizationBuild(admin);
      await dbClient.builds.updateProcessingStatus(build!.id, "success");
      await seedCapture(build!.id, "a", { captureDurationMs: 3000 });

      const [, result] = await serverClient.snapshots.listSlowest();

      expect(result?.snapshots).toEqual([]);
    });
  });

  describe("getHistory", () => {
    const createBuildWithStory = async (
      projectId: string,
      admin: User,
      branch: string,
      targetId = "story-a",
      overrides: Partial<typeof snapshots.$inferInsert> = {},
    ) => {
      const build = await dbClient.builds.create({
        projectId,
        branch,
        commitSha: uuidv7().replaceAll("-", "").padEnd(40, "0"),
        artifactPath: "builds/seed/artifact",
        createdBy: admin.id,
      });
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build!.id,
            ...VIEWPORT,
            targetId,
            targetTitle: "A",
            targetName: "a",
            ...overrides,
          },
        ],
      });

      return { build: build!, snapshot: snapshot! };
    };

    const assignVariant = async (projectId: string, snapshotId: string, variantId?: string) => {
      const id =
        variantId ??
        (await dbClient.snapshotVariants.create({
          projectId,
          browser: VIEWPORT.browser,
          viewportWidth: VIEWPORT.viewportWidth,
          viewportHeight: VIEWPORT.viewportHeight,
          targetId: "story-a",
          snapshotId,
        }))!.id;
      await dbClient.snapshots.setVariant(snapshotId, id);

      return id;
    };

    test("lists the snapshot and the ones before it on the main branch, newest first", async ({
      admin,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuildWithStory(projectId, admin, "main");
      const second = await createBuildWithStory(projectId, admin, "main");
      const third = await createBuildWithStory(projectId, admin, "main");
      await createBuildWithStory(projectId, admin, "feature/other");
      await createBuildWithStory(projectId, admin, "main", "story-b");
      const variant = await assignVariant(projectId, first.snapshot.id);
      await assignVariant(projectId, second.snapshot.id);
      await assignVariant(projectId, third.snapshot.id, variant);

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
      });

      expect(error).toBeNull();
      expect(result?.branch).toBe("main");
      expect(result?.snapshots.map(({ id, buildId }) => ({ id, buildId }))).toEqual([
        { id: third.snapshot.id, buildId: third.build.id },
        { id: second.snapshot.id, buildId: second.build.id },
        { id: first.snapshot.id, buildId: first.build.id },
      ]);
      expect(result?.snapshots[0]?.variantId).toBe(variant);
      expect(result?.snapshots[1]?.variantId).not.toBe(variant);
      expect(result?.snapshots[2]?.variantId).toBe(variant);
    });

    test("lists the matching snapshots on the requested branch up to the limit", async ({
      admin,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      await createBuildWithStory(projectId, admin, "main");
      await createBuildWithStory(projectId, admin, "feature/other");
      const latest = await createBuildWithStory(projectId, admin, "feature/other");

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: latest.snapshot.id,
        branch: "feature/other",
        limit: 1,
      });

      expect(error).toBeNull();
      expect(result?.branch).toBe("feature/other");
      expect(result?.snapshots.map(({ id }) => id)).toEqual([latest.snapshot.id]);
    });

    test("pages through the history with a cursor", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuildWithStory(projectId, admin, "main");
      const second = await createBuildWithStory(projectId, admin, "main");
      const third = await createBuildWithStory(projectId, admin, "main");

      const [firstError, firstPage] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
        limit: 2,
      });

      expect(firstError).toBeNull();
      expect(firstPage?.snapshots.map(({ id }) => id)).toEqual([
        third.snapshot.id,
        second.snapshot.id,
      ]);
      expect(firstPage?.nextCursor).toEqual({
        createdAt: second.build.createdAt,
        buildId: second.build.id,
        direction: "next",
      });
      expect(firstPage?.previousCursor).toBeNull();

      const [secondError, secondPage] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
        limit: 2,
        cursor: firstPage!.nextCursor!,
      });

      expect(secondError).toBeNull();
      expect(secondPage?.snapshots.map(({ id }) => id)).toEqual([first.snapshot.id]);
      expect(secondPage?.nextCursor).toBeNull();
    });

    test("starts at the snapshot and pages toward newer builds", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuildWithStory(projectId, admin, "main");
      const second = await createBuildWithStory(projectId, admin, "main");
      const third = await createBuildWithStory(projectId, admin, "main");
      const fourth = await createBuildWithStory(projectId, admin, "main");
      const fifth = await createBuildWithStory(projectId, admin, "main");

      const [anchorError, anchorPage] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
        limit: 1,
      });

      expect(anchorError).toBeNull();
      expect(anchorPage?.snapshots.map(({ id }) => id)).toEqual([third.snapshot.id]);
      expect(anchorPage?.nextCursor).toEqual({
        createdAt: third.build.createdAt,
        buildId: third.build.id,
        direction: "next",
      });
      expect(anchorPage?.previousCursor).toEqual({
        createdAt: third.build.createdAt,
        buildId: third.build.id,
        direction: "previous",
      });

      const [olderError, olderPage] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
        limit: 2,
        cursor: anchorPage!.nextCursor!,
      });

      expect(olderError).toBeNull();
      expect(olderPage?.snapshots.map(({ id }) => id)).toEqual([
        second.snapshot.id,
        first.snapshot.id,
      ]);
      expect(olderPage?.nextCursor).toBeNull();

      const [newerError, newerPage] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
        limit: 1,
        cursor: anchorPage!.previousCursor!,
      });

      expect(newerError).toBeNull();
      expect(newerPage?.snapshots.map(({ id }) => id)).toEqual([fourth.snapshot.id]);
      expect(newerPage?.previousCursor).toEqual({
        createdAt: fourth.build.createdAt,
        buildId: fourth.build.id,
        direction: "previous",
      });

      const [newestError, newestPage] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
        limit: 2,
        cursor: newerPage!.previousCursor!,
      });

      expect(newestError).toBeNull();
      expect(newestPage?.snapshots.map(({ id }) => id)).toEqual([fifth.snapshot.id]);
      expect(newestPage?.previousCursor).toBeNull();
      expect(newestPage?.nextCursor).toEqual({
        createdAt: fifth.build.createdAt,
        buildId: fifth.build.id,
        direction: "next",
      });
    });

    test("has no newer page when the snapshot is the latest on the branch", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      await createBuildWithStory(projectId, admin, "main");
      const latest = await createBuildWithStory(projectId, admin, "main");

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: latest.snapshot.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshots).toHaveLength(2);
      expect(result?.previousCursor).toBeNull();
    });

    test("starts a feature branch snapshot at the main builds before it", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuildWithStory(projectId, admin, "main");
      const second = await createBuildWithStory(projectId, admin, "main");
      const feature = await createBuildWithStory(projectId, admin, "feature/other");
      const third = await createBuildWithStory(projectId, admin, "main");

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: feature.snapshot.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ id }) => id)).toEqual([
        second.snapshot.id,
        first.snapshot.id,
      ]);

      const [newerError, newerPage] = await serverClient.snapshots.getHistory({
        snapshotId: feature.snapshot.id,
        cursor: result!.previousCursor!,
      });

      expect(newerError).toBeNull();
      expect(newerPage?.snapshots.map(({ id }) => id)).toEqual([third.snapshot.id]);
    });

    test("centers the first page on the snapshot when asked", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      await createBuildWithStory(projectId, admin, "main");
      const second = await createBuildWithStory(projectId, admin, "main");
      const third = await createBuildWithStory(projectId, admin, "main");
      const fourth = await createBuildWithStory(projectId, admin, "main");
      const fifth = await createBuildWithStory(projectId, admin, "main");

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
        limit: 3,
        align: "center",
      });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ id }) => id)).toEqual([
        fourth.snapshot.id,
        third.snapshot.id,
        second.snapshot.id,
      ]);
      expect(result?.previousCursor).toEqual({
        createdAt: fourth.build.createdAt,
        buildId: fourth.build.id,
        direction: "previous",
      });
      expect(result?.nextCursor).toEqual({
        createdAt: second.build.createdAt,
        buildId: second.build.id,
        direction: "next",
      });

      const [newerError, newerPage] = await serverClient.snapshots.getHistory({
        snapshotId: third.snapshot.id,
        cursor: result!.previousCursor!,
        align: "center",
      });

      expect(newerError).toBeNull();
      expect(newerPage?.snapshots.map(({ id }) => id)).toEqual([fifth.snapshot.id]);
      expect(newerPage?.previousCursor).toBeNull();
    });

    test("keeps a newer page when a centered page only fits the snapshot", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuildWithStory(projectId, admin, "main");
      const second = await createBuildWithStory(projectId, admin, "main");

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: first.snapshot.id,
        limit: 1,
        align: "center",
      });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ id }) => id)).toEqual([first.snapshot.id]);
      expect(result?.previousCursor).toEqual({
        createdAt: first.build.createdAt,
        buildId: first.build.id,
        direction: "previous",
      });

      const [newerError, newerPage] = await serverClient.snapshots.getHistory({
        snapshotId: first.snapshot.id,
        cursor: result!.previousCursor!,
      });

      expect(newerError).toBeNull();
      expect(newerPage?.snapshots.map(({ id }) => id)).toEqual([second.snapshot.id]);
    });

    test("centers a feature branch snapshot between the main builds around it", async ({
      admin,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuildWithStory(projectId, admin, "main");
      const feature = await createBuildWithStory(projectId, admin, "feature/other");
      const second = await createBuildWithStory(projectId, admin, "main");

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: feature.snapshot.id,
        align: "center",
      });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ id }) => id)).toEqual([
        second.snapshot.id,
        first.snapshot.id,
      ]);
      expect(result?.previousCursor).toBeNull();
      expect(result?.nextCursor).toBeNull();
    });

    test("includes each snapshot's image and warning flag", async ({ admin }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      await createBuildWithStory(projectId, admin, "main", "story-a", {
        imagePath: "snapshots/clean.png",
      });
      const warning = await createBuildWithStory(projectId, admin, "main", "story-a", {
        imagePath: "snapshots/warning.png",
        hasUncaughtPageError: true,
      });

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: warning.snapshot.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ imagePath, flags }) => ({ imagePath, flags }))).toEqual([
        { imagePath: "snapshots/warning.png", flags: ["warning"] },
        { imagePath: "snapshots/clean.png", flags: [] },
      ]);
    });

    test("flags the snapshots that had no baseline to compare against as new", async ({
      admin,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const first = await createBuildWithStory(projectId, admin, "main", "story-a", {
        status: "success",
      });
      const second = await createBuildWithStory(projectId, admin, "main", "story-a", {
        status: "success",
      });
      await dbClient.diffs.create({
        snapshotId: first.snapshot.id,
        processingStatus: "success",
        reviewStatus: "auto_approved",
      });
      await dbClient.diffs.create({
        snapshotId: second.snapshot.id,
        processingStatus: "success",
        reviewStatus: "unchanged",
        pixelDiffCount: 0,
        diffPercent: 0,
      });

      const [error, result] = await serverClient.snapshots.getHistory({
        snapshotId: second.snapshot.id,
      });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ flags }) => flags)).toEqual([[], ["new"]]);
    });

    test("should not find a snapshot that does not exist", async ({ admin: _ }) => {
      const [error] = await serverClient.snapshots.getHistory({
        snapshotId: "01900000-0000-7000-8000-000000000000",
      });

      expect(error?.code).toBe("NOT_FOUND");
    });
  });

  describe("getStatusHistory", () => {
    const createStatusHistory = async (
      projectId: string,
      count: number,
      overrides: Partial<typeof snapshots.$inferInsert> = {},
    ) => {
      const createdBuilds = await db
        .insert(builds)
        .values(
          Array.from({ length: count }, (_, index) => ({
            projectId,
            branch: index % 2 === 0 ? "main" : "feature/other",
            commitSha: String(index).padStart(40, "0"),
            artifactPath: "builds/seed/artifact",
            createdAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
          })),
        )
        .returning();

      return db
        .insert(snapshots)
        .values(
          createdBuilds.map(({ id }) => ({
            buildId: id,
            ...VIEWPORT,
            targetId: "story-a",
            targetTitle: "A",
            targetName: "a",
            status: "error" as const,
            ...overrides,
          })),
        )
        .returning();
    };

    const getIds = (entries: { id: string }[] | undefined) => entries?.map(({ id }) => id);

    test("lists the snapshot in the newest builds on every branch, oldest first", async ({
      admin: _,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const history = await createStatusHistory(addResult!.projectId, 52);
      await createStatusHistory(addResult!.projectId, 1, { targetId: "story-b" });

      const [error, result] = await serverClient.snapshots.getStatusHistory({
        snapshotId: history[0]!.id,
      });

      expect(error).toBeNull();
      expect(getIds(result?.snapshots)).toEqual(getIds(history.slice(2)));
      expect(result?.snapshots.slice(0, 2)).toEqual([
        expect.objectContaining({ branch: "main", isMainBranch: true, status: "error" }),
        expect.objectContaining({ branch: "feature/other", isMainBranch: false, status: "error" }),
      ]);
    });

    test("centers on a snapshot that is too old to be among the newest", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const history = await createStatusHistory(addResult!.projectId, 110);

      const [error, result] = await serverClient.snapshots.getStatusHistory({
        snapshotId: history[50]!.id,
        align: "center",
      });

      expect(error).toBeNull();
      expect(getIds(result?.snapshots)).toEqual(getIds(history.slice(26, 76)));
    });

    test("fills up with newer builds when few are older than the snapshot", async ({
      admin: _,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const history = await createStatusHistory(addResult!.projectId, 60);

      const [error, result] = await serverClient.snapshots.getStatusHistory({
        snapshotId: history[3]!.id,
        align: "center",
      });

      expect(error).toBeNull();
      expect(getIds(result?.snapshots)).toEqual(getIds(history.slice(0, 50)));
    });

    test("keeps the newest builds when the snapshot is among them", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const history = await createStatusHistory(addResult!.projectId, 60);

      const [error, result] = await serverClient.snapshots.getStatusHistory({
        snapshotId: history[10]!.id,
        align: "center",
      });

      expect(error).toBeNull();
      expect(getIds(result?.snapshots)).toEqual(getIds(history.slice(10)));
    });

    test("leaves out builds where the snapshot has no result", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const [finished] = await createStatusHistory(projectId, 1);
      await createStatusHistory(projectId, 1, { status: "skipped" });
      await createStatusHistory(projectId, 1, { status: "canceled" });
      await createStatusHistory(projectId, 1, { status: "success" });
      const [processing] = await createStatusHistory(projectId, 1, { status: "processing" });

      const [error, result] = await serverClient.snapshots.getStatusHistory({
        snapshotId: processing!.id,
        align: "center",
      });

      expect(error).toBeNull();
      expect(getIds(result?.snapshots)).toEqual([finished!.id]);
    });

    test("should not find a snapshot that does not exist", async ({ admin: _ }) => {
      const [error] = await serverClient.snapshots.getStatusHistory({
        snapshotId: "01900000-0000-7000-8000-000000000000",
      });

      expect(error?.code).toBe("NOT_FOUND");
    });
  });

  describe("getDurationHistory", () => {
    const createDurationHistory = async (
      projectId: string,
      durations: (number | null)[],
      overrides: Partial<typeof builds.$inferInsert> = {},
    ) => {
      const createdBuilds = await db
        .insert(builds)
        .values(
          durations.map((_, index) => ({
            projectId,
            branch: "main",
            commitSha: String(index).padStart(40, "0"),
            artifactPath: "builds/seed/artifact",
            createdAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
            ...overrides,
          })),
        )
        .returning();
      const createdSnapshots = await db
        .insert(snapshots)
        .values(
          createdBuilds.map(({ id }, index) => ({
            buildId: id,
            ...VIEWPORT,
            targetId: "story-a",
            targetTitle: "A",
            targetName: "a",
            status: "success" as const,
            captureDurationMs: durations[index],
          })),
        )
        .returning();
      await db.insert(snapshots).values(
        createdBuilds.map(({ id }) => ({
          buildId: id,
          ...VIEWPORT,
          viewportWidth: VIEWPORT.viewportWidth + 100,
          targetId: "story-a",
          targetTitle: "A",
          targetName: "a",
          status: "success" as const,
          captureDurationMs: 5000,
        })),
      );
      await Promise.all(
        createdBuilds.map(({ id }) => dbClient.buildMedianCaptureDurations.refresh(id)),
      );

      return createdSnapshots;
    };

    const getDurations = (
      entries: { captureDurationMs: number; medianCaptureDurationMs: number | null }[] | undefined,
    ) =>
      entries?.map(({ captureDurationMs, medianCaptureDurationMs }) => [
        captureDurationMs,
        medianCaptureDurationMs,
      ]);

    test("lists how long the snapshot took on any branch, oldest first", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const [, , latest] = await createDurationHistory(projectId, [400, null, 600]);
      await createDurationHistory(projectId, [900], {
        branch: "feature/other",
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 1, 30)).toISOString(),
      });

      const [error, result] = await serverClient.snapshots.getDurationHistory({
        snapshotId: latest!.id,
      });

      expect(error).toBeNull();
      expect(getDurations(result?.snapshots)).toEqual([
        [400, 400],
        [900, 400],
        [600, 600],
      ]);
    });

    test("compares a branch snapshot with the last main build that has a median", async ({
      admin: _,
    }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;
      const [, , canceled] = await createDurationHistory(projectId, [400, 500, 600]);
      await db
        .delete(buildMedianCaptureDurations)
        .where(eq(buildMedianCaptureDurations.buildId, canceled!.buildId));
      const [branchSnapshot] = await createDurationHistory(projectId, [900], {
        branch: "feature/other",
        createdAt: new Date(Date.UTC(2026, 0, 1, 1)).toISOString(),
      });

      const [error, result] = await serverClient.snapshots.getDurationHistory({
        snapshotId: branchSnapshot!.id,
        align: "center",
      });

      expect(error).toBeNull();
      expect(getDurations(result?.snapshots)).toEqual([
        [400, 400],
        [500, 500],
        [600, 500],
        [900, 500],
      ]);
    });

    test("centers on a snapshot that is too old to be among the newest", async ({ admin: _ }) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const history = await createDurationHistory(
        addResult!.projectId,
        Array.from({ length: 110 }, (_value, index) => 100 + index),
      );

      const [error, result] = await serverClient.snapshots.getDurationHistory({
        snapshotId: history[50]!.id,
        align: "center",
      });

      expect(error).toBeNull();
      expect(result?.snapshots.map(({ id }) => id)).toEqual(
        history.slice(26, 76).map(({ id }) => id),
      );
    });

    test("should not find a snapshot that does not exist", async ({ admin: _ }) => {
      const [error] = await serverClient.snapshots.getDurationHistory({
        snapshotId: "01900000-0000-7000-8000-000000000000",
      });

      expect(error?.code).toBe("NOT_FOUND");
    });
  });

  describe("getCounts", () => {
    test("should let a personal access token read a build's snapshot counts", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-a" }],
      });
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error, result] = await serverClient.snapshots.getCounts({ buildId: build.id });

      expect(error).toBeNull();
      expect(result?.queued).toBe(1);
    });

    test("should return NOT_FOUND for a build that does not exist", async ({ admin: _ }) => {
      const [error] = await serverClient.snapshots.getCounts({
        buildId: "019edfc7-e040-7492-86b2-ccfdc00cf6e2",
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns the count of snapshots in each display status", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);

      const [queued, unchanged, autoApproved, approved, needsReview, rejected, renderError] =
        await dbClient.snapshots.createMany({
          values: [
            { buildId: build.id, ...VIEWPORT, targetId: "queued" },
            { buildId: build.id, ...VIEWPORT, targetId: "unchanged", status: "success" },
            { buildId: build.id, ...VIEWPORT, targetId: "auto_approved", status: "success" },
            { buildId: build.id, ...VIEWPORT, targetId: "approved", status: "success" },
            { buildId: build.id, ...VIEWPORT, targetId: "needs_review", status: "success" },
            { buildId: build.id, ...VIEWPORT, targetId: "rejected", status: "success" },
            {
              buildId: build.id,
              ...VIEWPORT,
              targetId: "render-error",
              status: "success",
              hasRenderError: true,
            },
          ],
        });

      await dbClient.diffs.create({
        snapshotId: unchanged!.id,
        processingStatus: "success",
        reviewStatus: "unchanged",
        pixelDiffCount: 0,
        diffPercent: 0,
      });
      await dbClient.diffs.create({
        snapshotId: autoApproved!.id,
        processingStatus: "success",
        reviewStatus: "auto_approved",
        pixelDiffCount: 256,
        diffPercent: 5,
      });
      await dbClient.diffs.create({
        snapshotId: approved!.id,
        processingStatus: "success",
        reviewStatus: "approved",
      });
      await dbClient.diffs.create({
        snapshotId: needsReview!.id,
        processingStatus: "success",
        reviewStatus: "needs_review",
      });
      await dbClient.diffs.create({
        snapshotId: rejected!.id,
        processingStatus: "success",
        reviewStatus: "rejected",
      });
      await dbClient.diffs.create({
        snapshotId: renderError!.id,
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      expect(queued).toBeTruthy();

      const [error, counts] = await serverClient.snapshots.getCounts({ buildId: build.id });

      expect(error).toBeNull();
      expect(counts).toEqual({
        unchanged: 1,
        auto_approved: 1,
        approved: 1,
        needs_review: 1,
        rejected: 1,
        error: 1,
        canceled: 0,
        skipped: 0,
        queued: 1,
        processing: 0,
      });
    });
  });

  describe("getAdjacent", () => {
    test("should return NOT_FOUND for a missing snapshot id", async ({ admin: _ }) => {
      const [error] = await serverClient.snapshots.getAdjacent({
        snapshotId: uuidv7(),
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("returns NOT_FOUND for a snapshot belonging to a different organization", async ({
      admin,
    }) => {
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

      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: otherBuild!.id, ...VIEWPORT, targetId: "story-a" }],
      });

      const [error] = await serverClient.snapshots.getAdjacent({
        snapshotId: snapshot!.id,
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    const seedReviewQueue = async (buildId: string) => {
      const [first, second, third, noDiff, errored] = await dbClient.snapshots.createMany({
        values: [
          { buildId, ...VIEWPORT, targetId: "a", targetTitle: "A", status: "success" },
          { buildId, ...VIEWPORT, targetId: "b", targetTitle: "B", status: "success" },
          { buildId, ...VIEWPORT, targetId: "c", targetTitle: "C", status: "success" },
          { buildId, ...VIEWPORT, targetId: "d", targetTitle: "D", status: "success" },
          {
            buildId,
            ...VIEWPORT,
            targetId: "e",
            targetTitle: "E",
            status: "error",
            hasRenderError: true,
          },
        ],
      });

      await dbClient.diffs.create({
        snapshotId: first!.id,
        processingStatus: "success",
        reviewStatus: "needs_review",
      });
      await dbClient.diffs.create({
        snapshotId: second!.id,
        processingStatus: "success",
        reviewStatus: "rejected",
      });
      await dbClient.diffs.create({
        snapshotId: third!.id,
        processingStatus: "success",
        reviewStatus: "approved",
      });
      await dbClient.diffs.create({
        snapshotId: noDiff!.id,
        processingStatus: "success",
        reviewStatus: "unchanged",
      });

      return { first: first!, second: second!, third: third!, noDiff: noDiff!, errored: errored! };
    };

    test("navigates every snapshot in the build when no filters are given", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const { first, second, errored } = await seedReviewQueue(build.id);

      const [error, result] = await serverClient.snapshots.getAdjacent({
        snapshotId: first.id,
        buildId: build.id,
      });

      expect(error).toBeNull();
      expect(result).toEqual({
        prevSnapshotId: errored.id,
        nextSnapshotId: second.id,
        position: 2,
        total: 5,
      });
    });

    test("navigates only the snapshots matching the given filters", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const { first, second } = await seedReviewQueue(build.id);

      const [error, result] = await serverClient.snapshots.getAdjacent({
        snapshotId: first.id,
        buildId: build.id,
        statuses: ["needs_review", "rejected"],
      });

      expect(error).toBeNull();
      expect(result).toEqual({
        prevSnapshotId: null,
        nextSnapshotId: second.id,
        position: 1,
        total: 2,
      });
    });

    test("navigates in the order of the given sort", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const { a, b, c } = await seedSortableSnapshots(build.id);

      const [error, result] = await serverClient.snapshots.getAdjacent({
        snapshotId: b.id,
        buildId: build.id,
        sort: "duration",
        sortDirection: "asc",
      });
      const [reversedError, reversed] = await serverClient.snapshots.getAdjacent({
        snapshotId: b.id,
        buildId: build.id,
        sort: "name",
        sortDirection: "desc",
      });

      expect(error).toBeNull();
      expect(result).toEqual({
        prevSnapshotId: null,
        nextSnapshotId: a.id,
        position: 1,
        total: 4,
      });
      expect(reversedError).toBeNull();
      expect(reversed).toEqual({
        prevSnapshotId: c.id,
        nextSnapshotId: a.id,
        position: 3,
        total: 4,
      });
    });

    test("navigates only the snapshots matching a flag filter", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      const { b, d } = await seedFlags(projectId, build.id);

      const [error, result] = await serverClient.snapshots.getAdjacent({
        snapshotId: b.id,
        buildId: build.id,
        flags: ["flaky"],
      });

      expect(error).toBeNull();
      expect(result).toEqual({
        prevSnapshotId: null,
        nextSnapshotId: d.id,
        position: 1,
        total: 2,
      });
    });

    test("navigates the current baselines across projects when no build is given", async ({
      admin,
    }) => {
      const { projectId, build } = await createProjectAndBuild(admin, "main");
      const { projectId: otherProjectId, build: otherBuild } = await createProjectAndBuild(
        admin,
        "main",
      );
      const [badge, tabs, card] = await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, targetId: "badge", targetTitle: "Badge" },
          { buildId: build.id, targetId: "tabs", targetTitle: "Tabs" },
          { buildId: otherBuild.id, targetId: "card", targetTitle: "Card" },
        ].map((target) => ({ ...target, ...VIEWPORT, targetName: "Default" })),
      });
      await makeBaseline(admin, projectId, badge!);
      await makeBaseline(admin, projectId, tabs!);
      await makeBaseline(admin, otherProjectId, card!);

      const [error, result] = await serverClient.snapshots.getAdjacent({
        snapshotId: card!.id,
        sort: "name",
      });
      const [filteredError, filtered] = await serverClient.snapshots.getAdjacent({
        snapshotId: badge!.id,
        projectIds: [projectId],
        sort: "name",
      });

      expect(error).toBeNull();
      expect(result).toEqual({
        prevSnapshotId: badge!.id,
        nextSnapshotId: tabs!.id,
        position: 2,
        total: 3,
      });
      expect(filteredError).toBeNull();
      expect(filtered).toEqual({
        prevSnapshotId: null,
        nextSnapshotId: tabs!.id,
        position: 1,
        total: 2,
      });
    });
  });

  describe("listFlags", () => {
    test("lists the flags present in the build", async ({ admin }) => {
      const { projectId, build } = await createProjectAndBuild(admin);
      await seedFlags(projectId, build.id);

      const [error, result] = await serverClient.snapshots.listFlags({ buildId: build.id });

      expect(error).toBeNull();
      expect(result).toEqual({ flags: ["flaky", "warning"] });
    });

    test("should list flaky when a snapshot flaked", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await seedRetries(build.id);

      const [error, result] = await serverClient.snapshots.listFlags({ buildId: build.id });

      expect(error).toBeNull();
      expect(result).toEqual({ flags: ["flaky"] });
    });

    test("lists new when the build has a new snapshot", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await seedSnapshotsWithAndWithoutBaseline(build.id);

      const [error, result] = await serverClient.snapshots.listFlags({ buildId: build.id });

      expect(error).toBeNull();
      expect(result).toEqual({ flags: ["new"] });
    });

    test("lists no flags when no snapshot carries one", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "a" }],
      });

      const [error, result] = await serverClient.snapshots.listFlags({ buildId: build.id });

      expect(error).toBeNull();
      expect(result).toEqual({ flags: [] });
    });

    test("lists the flags across the current baselines when no build is given", async ({
      admin,
    }) => {
      const { projectId, build } = await createProjectAndBuild(admin, "main");
      const otherOrgBuild = await createOtherOrganizationBuild(admin);
      const { a, b } = await seedFlags(projectId, build.id);
      await makeBaseline(admin, projectId, a);
      await makeBaseline(admin, projectId, b);
      await dbClient.snapshots.createMany({
        values: [
          { buildId: otherOrgBuild!.id, ...VIEWPORT, targetId: "z", hasUncaughtPageError: true },
        ],
      });

      const [error, result] = await serverClient.snapshots.listFlags({});

      expect(error).toBeNull();
      expect(result).toEqual({ flags: ["flaky"] });
    });

    test("returns NOT_FOUND for a build belonging to a different organization", async ({
      admin,
    }) => {
      const otherOrgBuild = await createOtherOrganizationBuild(admin);

      const [error] = await serverClient.snapshots.listFlags({ buildId: otherOrgBuild!.id });

      expect(error?.code).toBe("NOT_FOUND");
    });
  });

  describe("rebuild", () => {
    const seedRebuildableSnapshot = async (admin: User) => {
      const [, addResult] = await serverClient.projects.add(TEST_PROJECT);
      const projectId = addResult!.projectId;

      const build = await dbClient.builds.create({
        projectId,
        branch: "feature/test",
        commitSha: "a".repeat(40),
        artifactPath: `${projectId}/builds/seed/artifact.tar.gz`,
        createdBy: admin.id,
        processingStatus: "success",
      });
      await storage.uploadFile(build!.artifactPath, Buffer.from("artifact"), "application/gzip");

      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: build!.id, ...VIEWPORT, targetId: "story-a", status: "success" }],
      });
      await dbClient.diffs.create({ snapshotId: snapshot!.id, processingStatus: "success" });

      return { projectId, build: build!, snapshot: snapshot! };
    };

    test("should return UNAUTHORIZED when no session cookie is provided", async () => {
      vi.mocked(headers).mockResolvedValue(new Headers());

      const [error] = await serverClient.snapshots.rebuild({
        buildId: uuidv7(),
        snapshotIds: [uuidv7()],
      });

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return FORBIDDEN for a viewer", async ({ viewer: _ }) => {
      const [error] = await serverClient.snapshots.rebuild({
        buildId: uuidv7(),
        snapshotIds: [uuidv7()],
      });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should let an access token that can write builds rebuild a snapshot", async ({
      admin,
    }) => {
      const { build, snapshot } = await seedRebuildableSnapshot(admin);
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { builds: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.snapshots.rebuild({
        buildId: build.id,
        snapshotIds: [snapshot.id],
      });

      expect(error).toBeNull();
      expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({ status: "queued" });
    });

    test("should return FORBIDDEN for an access token that can only read builds", async ({
      admin: _,
    }) => {
      const [, token] = await serverClient.accessTokens.create({ name: "cursor" });

      asBearer(token!.token);

      const [error] = await serverClient.snapshots.rebuild({
        buildId: uuidv7(),
        snapshotIds: [uuidv7()],
      });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return FORBIDDEN for a viewer's access token", async ({ viewer: _ }) => {
      const [, token] = await serverClient.accessTokens.create({
        name: "ci",
        permissions: { builds: ["write"] },
      });

      asBearer(token!.token);

      const [error] = await serverClient.snapshots.rebuild({
        buildId: uuidv7(),
        snapshotIds: [uuidv7()],
      });

      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should return NOT_FOUND for a build outside the user's organization", async ({
      admin: _,
    }) => {
      const [error] = await serverClient.snapshots.rebuild({
        buildId: uuidv7(),
        snapshotIds: [uuidv7()],
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("requeues the snapshot and puts its build back to queued", async ({ admin }) => {
      const { build, snapshot } = await seedRebuildableSnapshot(admin);

      const [error, result] = await serverClient.snapshots.rebuild({
        buildId: build.id,
        snapshotIds: [snapshot.id],
      });

      expect(error).toBeNull();
      expect(result).toEqual({ ok: true });
      expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({
        status: "queued",
        captureAttempt: 2,
      });
      expect(await dbClient.builds.findById(build.id)).toMatchObject({
        processingStatus: "queued",
      });
    });

    test("marks a finished snapshot rebuildable and rebuilds it while the rest of the build runs", async ({
      admin,
    }) => {
      const { build, snapshot } = await seedRebuildableSnapshot(admin);
      await dbClient.snapshots.createMany({
        values: [{ buildId: build.id, ...VIEWPORT, targetId: "story-b", status: "processing" }],
      });
      await dbClient.builds.updateProcessingStatus(build.id, "processing");

      const [, getResult] = await serverClient.snapshots.getOne({ snapshotId: snapshot.id });
      expect(getResult?.snapshot.isRebuildable).toBe(true);

      const [error, result] = await serverClient.snapshots.rebuild({
        buildId: build.id,
        snapshotIds: [snapshot.id],
      });

      expect(error).toBeNull();
      expect(result).toEqual({ ok: true });
      expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({ status: "queued" });
      expect(await dbClient.builds.findById(build.id)).toMatchObject({
        processingStatus: "processing",
      });
    });

    test("should return CONFLICT for a snapshot that is still being captured", async ({
      admin,
    }) => {
      const { build, snapshot } = await seedRebuildableSnapshot(admin);
      await dbClient.diffs.removeBySnapshot(snapshot.id);
      await dbClient.snapshots.updateStatus(snapshot.id, "processing");
      await dbClient.builds.updateProcessingStatus(build.id, "processing");

      const [, getResult] = await serverClient.snapshots.getOne({ snapshotId: snapshot.id });
      expect(getResult?.snapshot.isRebuildable).toBe(false);

      const [error] = await serverClient.snapshots.rebuild({
        buildId: build.id,
        snapshotIds: [snapshot.id],
      });

      expect(error?.code).toBe("CONFLICT");
      expect(error?.message).toContain("still being captured");
    });

    test("should return NOT_FOUND for a snapshot belonging to another build", async ({ admin }) => {
      const { build } = await seedRebuildableSnapshot(admin);
      const other = await seedRebuildableSnapshot(admin);

      const [error] = await serverClient.snapshots.rebuild({
        buildId: build.id,
        snapshotIds: [other.snapshot.id],
      });

      expect(error?.code).toBe("NOT_FOUND");
    });

    test("should return PRECONDITION_FAILED once the storybook has been cleaned up", async ({
      admin,
    }) => {
      const { build, snapshot } = await seedRebuildableSnapshot(admin);
      await storage.deletePrefix(build.artifactPath);

      const [error] = await serverClient.snapshots.rebuild({
        buildId: build.id,
        snapshotIds: [snapshot.id],
      });

      expect(error?.code).toBe("PRECONDITION_FAILED");
    });
  });

  describe("getThroughput", () => {
    test("should return UNAUTHORIZED without a session", async () => {
      const [error] = await serverClient.snapshots.getThroughput();

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should count snapshots by status in the hour their build was created in", async ({
      admin,
    }) => {
      const { build } = await createProjectAndBuild(admin);
      const createdAt = hoursAgo(30);
      await db.update(builds).set({ createdAt }).where(eq(builds.id, build.id));
      await seedSnapshotsWithAndWithoutBaseline(build.id);
      await dbClient.buildSnapshotCounts.refresh(build.id);

      const [error, result] = await serverClient.snapshots.getThroughput();

      expect(error).toBeNull();
      expect(result?.buckets).toHaveLength(72);
      const bucket = result?.buckets.find(
        ({ startsAt, endsAt }) => startsAt <= createdAt && createdAt < endsAt,
      );
      expect(bucket?.counts).toEqual([{ status: "needs_review", count: 2 }]);
    });

    test("should leave out snapshots that weren't captured", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await dbClient.snapshots.createMany({
        values: [
          { targetId: "a", status: "canceled" as const },
          { targetId: "b", status: "skipped" as const },
          { targetId: "c", status: "processing" as const },
        ].map((snapshot) => ({ buildId: build.id, ...VIEWPORT, ...snapshot })),
      });
      await dbClient.buildSnapshotCounts.refresh(build.id);

      const [, result] = await serverClient.snapshots.getThroughput();

      expect(result?.buckets.flatMap(({ counts }) => counts)).toEqual([]);
    });

    test("should leave out other organizations", async ({ admin }) => {
      const build = await createOtherOrganizationBuild(admin);
      await dbClient.snapshots.createMany({
        values: [{ buildId: build!.id, ...VIEWPORT, targetId: "a", status: "error" }],
      });
      await dbClient.buildSnapshotCounts.refresh(build!.id);

      const [, result] = await serverClient.snapshots.getThroughput();

      expect(result?.buckets.flatMap(({ counts }) => counts)).toEqual([]);
    });
  });

  describe("getCaptureDurations", () => {
    const seedCaptures = (
      buildId: string,
      captureDurationsMs: number[],
      values: Partial<typeof snapshots.$inferInsert> = {},
    ) =>
      dbClient.snapshots.createMany({
        values: captureDurationsMs.map((captureDurationMs, index) => ({
          buildId,
          ...VIEWPORT,
          targetId: `target-${index}`,
          status: "success" as const,
          captureDurationMs,
          ...values,
        })),
      });

    test("should return UNAUTHORIZED without a session", async () => {
      const [error] = await serverClient.snapshots.getCaptureDurations();

      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return percentiles for each day and for all 30 days", async ({ admin }) => {
      const { projectId, build: today } = await createProjectAndBuild(admin);
      const earlier = await dbClient.builds.create({
        projectId,
        branch: "main",
        commitSha: "b".repeat(40),
        artifactPath: "builds/seed/artifact",
        createdAt: hoursAgo(5 * 24),
      });
      await seedCaptures(
        today.id,
        Array.from({ length: 100 }, (_, index) => (index + 1) * 10),
      );
      await seedCaptures(
        earlier!.id,
        Array.from({ length: 300 }, () => 2345),
      );
      await dbClient.buildSnapshotCounts.refresh(today.id);
      await dbClient.buildSnapshotCounts.refresh(earlier!.id);

      const [error, result] = await serverClient.snapshots.getCaptureDurations();

      expect(error).toBeNull();
      expect(result?.overall).toEqual({ p50: 2300, p90: 2300, p99: 2300 });
      expect(result?.days).toHaveLength(30);
      expect(result?.days.at(-1)?.percentiles).toEqual({ p50: 500, p90: 900, p99: 990 });
      expect(result?.days.at(-6)?.percentiles).toEqual({ p50: 2300, p90: 2300, p99: 2300 });
      expect(result?.days.at(-2)?.percentiles).toBeNull();
    });

    test("should replace a snapshot's duration when it's captured again", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      const [snapshot] = await seedCaptures(build.id, [9000]);
      await dbClient.buildSnapshotCounts.refresh(build.id);
      await db
        .update(snapshots)
        .set({ captureDurationMs: 400 })
        .where(eq(snapshots.id, snapshot!.id));
      await dbClient.buildSnapshotCounts.refresh(build.id);

      const [, result] = await serverClient.snapshots.getCaptureDurations();

      expect(result?.overall).toEqual({ p50: 400, p90: 400, p99: 400 });
    });

    test("should leave out snapshots that failed to render", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await seedCaptures(build.id, [30_000], { hasRenderError: true });
      await dbClient.buildSnapshotCounts.refresh(build.id);

      const [, result] = await serverClient.snapshots.getCaptureDurations();

      expect(result?.overall).toBeNull();
    });

    test("should keep a day's percentiles after its builds are deleted", async ({ admin }) => {
      const { build } = await createProjectAndBuild(admin);
      await seedCaptures(build.id, [400]);
      await dbClient.buildSnapshotCounts.refresh(build.id);
      await db.delete(builds).where(eq(builds.id, build.id));

      const [, result] = await serverClient.snapshots.getCaptureDurations();

      expect(result?.days.at(-1)?.percentiles).toEqual({ p50: 400, p90: 400, p99: 400 });
    });

    test("should leave out other organizations", async ({ admin }) => {
      const build = await createOtherOrganizationBuild(admin);
      await seedCaptures(build!.id, [3000]);
      await dbClient.buildSnapshotCounts.refresh(build!.id);

      const [, result] = await serverClient.snapshots.getCaptureDurations();

      expect(result?.overall).toBeNull();
    });
  });
});
