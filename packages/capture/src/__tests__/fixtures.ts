import http from "node:http";
import type { AddressInfo } from "node:net";

import type { Browser, BrowserServer, BrowserType, Page } from "playwright";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { v7 as uuidv7 } from "uuid";
import { test as vitest, vi } from "vitest";

import { newPage } from "@ovr/capture-browser/browser";
import { listProcessFamily } from "@ovr/capture-browser/processTree";
import { startStaticProxy } from "@ovr/capture-browser/staticProxy";
import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { organization, projects, user as userTable } from "@ovr/db/schema";
import { metricsFixture, type TestMetrics } from "@ovr/metrics/testing";
import { buildRedisConnection, type RedisConnection } from "@ovr/queue";
import { storage } from "@ovr/storage";

import { captureBuildGroup, diffSnapshot } from "../snapshots";
import {
  IFRAME_HTML,
  photoPageFixture,
  uploadArtifactWithIframe,
  type PhotoPage,
} from "../testing";

export { describe, expect } from "vitest";

export { uploadArtifactWithIframe, writeStorybookBuildMarkers } from "../testing";

export const withCapturePage = async (
  buildDir: string,
  run: (page: Page) => Promise<void>,
): Promise<void> => {
  const proxy = await startStaticProxy(buildDir);
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage"] });

  try {
    const page = await newPage(await browser.newContext());
    await page.goto(`${proxy.origin}/iframe.html`, { waitUntil: "load" });
    await run(page);
  } finally {
    await browser.close();
    proxy.close();
  }
};

// Records the browsers capture launches, so tests can check their processes.
export const spyOnBrowserServers = (
  onLaunch?: (server: BrowserServer, index: number) => void,
  browserType: BrowserType = chromium,
) => {
  const launchServer = browserType.launchServer.bind(browserType);
  const servers: BrowserServer[] = [];
  const spy = vi.spyOn(browserType, "launchServer").mockImplementation(async (options) => {
    const server = await launchServer(options);
    onLaunch?.(server, servers.length);
    servers.push(server);
    return server;
  });
  return { spy, servers };
};

export const browserProcesses = async (server: BrowserServer): Promise<number[]> =>
  (await listProcessFamily(server.process().pid!)) ?? [];

export const hangForever = () => new Promise<never>(() => {});

// Rendering "story-hang" blocks the page's main thread, so the in-page render timeout never fires.
// With hangOnce, it only hangs in browsers marked by markFirstLaunchToHang.
export const iframeWithHangingStory = (hangOnce: boolean) =>
  IFRAME_HTML.replace(
    "_render(payload) {",
    `_render(payload) {
          if (payload.storyId === "story-hang" && (${!hangOnce} || window.__OVR_HANG__)) {
            while (true) {}
          }`,
  );

export const markFirstLaunchToHang = () => {
  // eslint-disable-next-line typescript/no-deprecated
  const connect = chromium.connect.bind(chromium);
  return vi.spyOn(chromium, "connect").mockImplementationOnce(async (...args) => {
    // eslint-disable-next-line typescript/no-deprecated
    const browser: Browser = await connect(...args);
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (contextOptions) => {
      const context = await newContext(contextOptions);
      await context.addInitScript({ content: "window.__OVR_HANG__ = true;" });
      return context;
    };
    return browser;
  });
};

export type Viewport = {
  browser: string;
  viewportWidth: number;
  viewportHeight: number;
  viewportName: string;
};

type ComparedSnapshot = {
  build: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
  snapshot: NonNullable<Awaited<ReturnType<typeof dbClient.snapshots.findById>>>;
  diff: NonNullable<Awaited<ReturnType<typeof dbClient.diffs.findBySnapshot>>>;
};

type WaitingRetry = ComparedSnapshot & { retryId: string };

type ComparedWith = { buildId: string; baselineSnapshotId: string | null };

type CaptureAndDiffBuild = {
  branch: string;
  createdAt: string;
  baseBuildId?: string;
  commitSha?: string;
  comparedWith?: ComparedWith;
};

type Fixtures = {
  user: typeof userTable.$inferSelect;
  organization: typeof organization.$inferSelect;
  project: typeof projects.$inferSelect;
  captureConfiguration: Viewport;
  mainBuild: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
  featureBuild: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
  /** The snapshots of `build`'s `parent` are still being taken. */
  stackedBuilds: {
    parent: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
    build: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
  };
  connection: RedisConnection;
  stuckImageUrl: string;
  approveBaseline: (input: {
    build: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
    targetId: string;
    imagePath: string;
  }) => Promise<void>;
  captureAndDiff: (
    build: CaptureAndDiffBuild,
    fill: number,
  ) => Promise<{
    build: NonNullable<Awaited<ReturnType<typeof dbClient.builds.create>>>;
    snapshot: NonNullable<Awaited<ReturnType<typeof dbClient.snapshots.createMany>>[number]>;
    diff: NonNullable<Awaited<ReturnType<typeof dbClient.diffs.create>>>;
  }>;
  photoPage: PhotoPage;
  /** Takes a page's snapshot in a new build and compares it with the latest baseline. */
  comparedSnapshot: (branch: string, page: string) => Promise<ComparedSnapshot>;
  /** A snapshot waiting to be retried. The page renders once for its baseline and once for it. */
  snapshotWithRetry: (page: string, branch?: string) => Promise<WaitingRetry>;
  metrics: TestMetrics;
};

export const test = vitest.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  user: async ({}, use) => {
    const [created] = await db
      .insert(userTable)
      .values({ id: uuidv7(), name: "Test User", email: `${uuidv7()}@example.com` })
      .returning();
    await use(created!);
  },

  // eslint-disable-next-line no-empty-pattern
  organization: async ({}, use) => {
    const [created] = await db
      .insert(organization)
      .values({ id: uuidv7(), name: "Test Org", slug: uuidv7(), createdAt: new Date() })
      .returning();
    await use(created!);
  },

  project: async ({ user, organization }, use) => {
    const [created] = await db
      .insert(projects)
      .values({
        name: "Test Project",
        gitMainBranch: "main",
        organizationId: organization.id,
        creatorId: user.id,
      })
      .returning();
    await use(created!);
  },

  // eslint-disable-next-line no-empty-pattern
  captureConfiguration: async ({}, use) => {
    await use({
      browser: "chromium",
      viewportWidth: 1280,
      viewportHeight: 800,
      viewportName: "desktop",
    });
  },

  mainBuild: async ({ project, user }, use) => {
    const created = await dbClient.builds.create({
      projectId: project.id,
      branch: "main",
      commitSha: "a".repeat(40),
      artifactPath: "builds/seed/artifact",
      createdBy: user.id,
    });
    await use(created!);
  },

  featureBuild: async ({ project, user }, use) => {
    const created = await dbClient.builds.create({
      projectId: project.id,
      branch: "feature/test",
      commitSha: "a".repeat(40),
      artifactPath: "builds/seed/artifact",
      createdBy: user.id,
    });
    await use(created!);
  },

  stackedBuilds: async ({ project, user, captureConfiguration }, use) => {
    const parent = await dbClient.builds.create({
      projectId: project.id,
      branch: "a",
      commitSha: "a1",
      processingStatus: "processing",
      artifactPath: "builds/a/artifact",
      createdBy: user.id,
    });
    await dbClient.buildExtractDefaults.create({
      buildId: parent!.id,
      targets: [],
      viewports: [captureConfiguration],
      diffThreshold: 0.05,
    });
    const build = await dbClient.builds.create({
      projectId: project.id,
      branch: "b",
      commitSha: "b1",
      processingStatus: "processing",
      artifactPath: "builds/b/artifact",
      createdBy: user.id,
    });
    await dbClient.stackedBuilds.create({
      buildId: build!.id,
      baseBranch: "a",
      baseCommitShas: ["a1"],
    });
    await use({ parent: parent!, build: build! });
  },

  // eslint-disable-next-line no-empty-pattern
  connection: async ({}, use) => {
    const connection = buildRedisConnection(process.env.REDIS_URL ?? "redis://localhost:6379", {
      maxRetriesPerRequest: null,
    });

    await use(connection);

    await connection.quit();
  },

  // eslint-disable-next-line no-empty-pattern
  stuckImageUrl: async ({}, use) => {
    // Sends the headers, then never sends the image.
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "image/png" });
      res.flushHeaders();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

    await use(`http://127.0.0.1:${(server.address() as AddressInfo).port}/stuck.png`);

    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  },

  approveBaseline: async ({ project, captureConfiguration }, use) => {
    await use(async ({ build, targetId, imagePath }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          { buildId: build.id, ...captureConfiguration, targetId, status: "success", imagePath },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId,
        snapshotId: snapshot!.id,
        approvedBy: build.createdBy,
      });
    });
  },

  // Captures target-a as a solid `fill` image in a new build and diffs it, the way the worker
  // does, then marks the build successful so later builds can use it as their merge base.
  captureAndDiff: async ({ project, user, captureConfiguration }, use) => {
    await use(async ({ comparedWith, ...build }, fill) => {
      const created = await dbClient.builds.create({
        projectId: project.id,
        commitSha: uuidv7().replaceAll("-", ""),
        artifactPath: "builds/artifact",
        createdBy: user.id,
        ...build,
      });

      if (comparedWith) {
        await dbClient.stackedBuilds.create({
          buildId: created!.id,
          baseBranch: "a",
          status: "resolved",
          parentBuildId: comparedWith.buildId,
        });
      }
      const imagePath = `builds/${created!.id}/snapshots/target-a.png`;
      const png = new PNG({ width: 2, height: 2 });
      png.data.fill(fill);
      await storage.uploadFile(imagePath, PNG.sync.write(png), "image/png");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: created!.id,
            ...captureConfiguration,
            targetId: "target-a",
            status: "success",
            imagePath,
            baselineSnapshotId: comparedWith?.baselineSnapshotId,
          },
        ],
      });
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });
      await diffSnapshot(snapshot!.id, diff!.id);
      await dbClient.builds.updateProcessingStatus(created!.id, "success");
      return { build: created!, snapshot: snapshot!, diff: diff! };
    });
  },

  photoPage: photoPageFixture,

  comparedSnapshot: async ({ project, user, captureConfiguration }, use) => {
    await use(async (branch, page) => {
      const id = uuidv7();
      const artifactPath = `builds/${id}/artifact`;
      await uploadArtifactWithIframe(artifactPath, page);
      const build = await dbClient.builds.create({
        id,
        projectId: project.id,
        branch,
        commitSha: id.replaceAll("-", ""),
        artifactPath,
        createdBy: user.id,
      });
      const [created] = await dbClient.snapshots.createMany({
        values: [{ buildId: id, ...captureConfiguration, targetId: "target-a" }],
      });
      await captureBuildGroup(id, captureConfiguration.browser, [created!.id]);
      const pending = await dbClient.diffs.findBySnapshot(created!.id);
      await diffSnapshot(created!.id, pending!.id);
      const [snapshot, diff] = await Promise.all([
        dbClient.snapshots.findById(created!.id),
        dbClient.diffs.findBySnapshot(created!.id),
      ]);
      return { build: build!, snapshot: snapshot!, diff: diff! };
    });
  },

  snapshotWithRetry: async ({ comparedSnapshot }, use) => {
    await use(async (page, branch = "feature/test") => {
      const baseline = await comparedSnapshot("main", page);
      await dbClient.builds.updateProcessingStatus(baseline.build.id, "success");

      const changed = await comparedSnapshot(branch, page);
      await dbClient.snapshotRetries.createMany({ values: [{ snapshotId: changed.snapshot.id }] });
      const retry = await dbClient.snapshotRetries.findBySnapshot(changed.snapshot.id);
      return { ...changed, retryId: retry!.id };
    });
  },

  metrics: metricsFixture,
});

export const enableFlakyDetection = (userId: string, settings: Record<string, unknown> = {}) =>
  dbClient.settings.upsert({
    key: "flaky_detection",
    value: { enabled: true, ...settings },
    updatedBy: userId,
  });
