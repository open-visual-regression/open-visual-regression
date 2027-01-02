import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Worker } from "bullmq";
import { PNG } from "pngjs";
import sharp from "sharp";
import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import {
  encodeLayout,
  LAYOUT_VERSION,
  layoutPathFor,
  type Layout,
} from "@ovr/diff-analysis/layout";
import { QueueName, type RedisConnection, type DiffJobPayload } from "@ovr/queue";
import { storage } from "@ovr/storage";

import { captureBuildGroup, diffSnapshot, enqueueSnapshotDiff } from "../snapshots";
import {
  describe,
  enableFlakyDetection,
  expect,
  spyOnBrowserServers,
  test,
  uploadArtifactWithIframe,
  type Viewport,
} from "./fixtures";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const IFRAME_HTML = await readFile(path.join(TEST_DIR, "html/iframe-static.html"), "utf-8");

const uploadPng = async (path: string, fill: number, width = 2, height = 2): Promise<void> => {
  const png = new PNG({ width, height });
  png.data.fill(fill);
  await storage.uploadFile(path, PNG.sync.write(png), "image/png");
};

const uploadSpeckledPng = async (
  path: string,
  fill: number,
  speckleFill: number,
  width = 100,
  height = 100,
): Promise<void> => {
  const png = new PNG({ width, height });
  png.data.fill(fill);
  const speckleStart = 0;
  png.data.fill(speckleFill, speckleStart, speckleStart + 4);
  await storage.uploadFile(path, PNG.sync.write(png), "image/png");
};

const diffCapture = async (
  build: NonNullable<BuildDbSchema>,
  captureConfiguration: Viewport,
  targetId: string,
  upload: (path: string) => Promise<void>,
) => {
  const imagePath = `builds/${build.id}/snapshots/${randomUUID()}.png`;
  await upload(imagePath);
  const image = Buffer.concat(await (await storage.getFileStream(imagePath)).toArray());

  const [snapshot] = await dbClient.snapshots.createMany({
    values: [
      {
        buildId: build.id,
        ...captureConfiguration,
        targetId,
        status: "success",
        imagePath,
        imageHash: createHash("sha256").update(image).digest("hex"),
      },
    ],
  });
  const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

  await diffSnapshot(snapshot!.id, diff!.id);

  return (await dbClient.snapshots.findById(snapshot!.id))!;
};

const collectDiffJob = async (connection: RedisConnection): Promise<DiffJobPayload> => {
  const worker = new Worker<DiffJobPayload>(QueueName.SNAPSHOT_DIFF, async (job) => job.data, {
    connection,
  });

  try {
    return await new Promise<DiffJobPayload>((resolve, reject) => {
      worker.on("completed", (job) => resolve(job.data));
      worker.on("failed", (_job, error) => reject(error));
    });
  } finally {
    await worker.close();
  }
};

type CaptureBuild = { id: string; artifactPath: string };

type CaptureConfiguration = {
  browser: string;
  viewportWidth: number;
  viewportHeight?: number;
  viewportName: string;
};

type RgbColor = { r: number; g: number; b: number };

describe("snapshots", () => {
  describe("captureBuildGroup", () => {
    test("should let a reviewer see a screenshot of the story, and move the build toward a diff once every story in the build has been captured", async ({
      mainBuild,
      captureConfiguration,
      connection,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      expect(captured).toMatchObject({ status: "success", hasRenderError: false });
      expect(captured!.imagePath).toBe(
        `${mainBuild.projectId}/builds/${mainBuild.id}/snapshots/${snapshot!.id}-1.png`,
      );

      const imageStream = await storage.getFileStream(captured!.imagePath!);
      const image = Buffer.concat(await imageStream.toArray());
      expect(captured!.imageHash).toBe(createHash("sha256").update(image).digest("hex"));

      const job = await collectDiffJob(connection);
      expect(job.snapshotId).toBe(snapshot!.id);
    });

    test.for([1, 2])(
      "should capture %sx as many image pixels as CSS pixels",
      async (deviceScaleFactor, { mainBuild, captureConfiguration }) => {
        await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
        const [snapshot] = await dbClient.snapshots.createMany({
          values: [
            {
              buildId: mainBuild.id,
              ...captureConfiguration,
              targetId: "story-a",
              deviceScaleFactor,
            },
          ],
        });

        await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id], {
          deviceScaleFactor,
        });

        const captured = await dbClient.snapshots.findById(snapshot!.id);
        expect(captured).toMatchObject({ status: "success" });
        const imageStream = await storage.getFileStream(captured!.imagePath!);
        const png = PNG.sync.read(Buffer.concat(await imageStream.toArray()));
        expect([png.width, png.height]).toEqual([
          captureConfiguration.viewportWidth * deviceScaleFactor,
          captureConfiguration.viewportHeight * deviceScaleFactor,
        ]);
      },
    );

    test("should record the pixel size of the captured image", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            deviceScaleFactor: 2,
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id], {
        deviceScaleFactor: 2,
      });

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      const imageStream = await storage.getFileStream(captured!.imagePath!);
      const png = PNG.sync.read(Buffer.concat(await imageStream.toArray()));
      expect(captured).toMatchObject({ imageWidth: png.width, imageHeight: png.height });
    });

    test("should re-enqueue a pending diff that was never dispatched", async ({
      mainBuild,
      captureConfiguration,
      connection,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-recovery",
          },
        ],
      });
      const existingDiff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

      await enqueueSnapshotDiff(snapshot!.id);

      const job = await collectDiffJob(connection);
      expect(job).toEqual({ snapshotId: snapshot!.id, diffId: existingDiff!.id });
    });

    test("should still let a reviewer see the story, flagged as a render error, when the story fails to render", async ({
      mainBuild,
      captureConfiguration,
      metrics,
    }) => {
      await uploadArtifactWithIframe(
        mainBuild.artifactPath,
        IFRAME_HTML.replace(
          'listener({ storyId: payload.storyId, status: "success" });',
          'listener({ storyId: payload.storyId, status: "error" });',
        ),
      );
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      expect(captured).toMatchObject({ status: "success", hasRenderError: true });

      const logs = await dbClient.snapshotLogs.findBySnapshot(snapshot!.id);
      expect(logs.length).toBeGreaterThan(0);

      const body = await metrics.scrape();
      expect(body).toContain(
        'ovr_snapshots_captured_total{browser="chromium",outcome="render_error"} 1',
      );
      expect(body).not.toContain(
        'ovr_snapshots_captured_total{browser="chromium",outcome="success"}',
      );
    });

    test("should still flag a render error when the story throws but Storybook reports it finished successfully", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(
        mainBuild.artifactPath,
        IFRAME_HTML.replace(
          'for (const listener of this._l["storyFinished"] || []) {',
          `for (const listener of this._l["storyThrewException"] || []) {
            listener({ message: "No QueryClient set, use QueryClientProvider to set one" });
          }
          for (const listener of this._l["storyFinished"] || []) {`,
        ),
      );
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      expect(captured).toMatchObject({ status: "success", hasRenderError: true });

      const logs = await dbClient.snapshotLogs.findBySnapshot(snapshot!.id);
      expect(logs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            level: "error",
            message: expect.stringContaining("No QueryClient set"),
          }),
        ]),
      );
    });

    test("should let a reviewer see the story as captured when the app logs a console error without an uncaught exception", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(
        mainBuild.artifactPath,
        IFRAME_HTML.replace("</body>", '<script>console.error("logged error");</script></body>'),
      );
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      expect(captured).toMatchObject({ status: "success", hasRenderError: false });

      const logs = await dbClient.snapshotLogs.findBySnapshot(snapshot!.id);
      expect(logs.some((log) => log.level === "error")).toBe(true);
    });

    test("should flag an uncaught page error separately from a render error when Storybook still reports success", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(
        mainBuild.artifactPath,
        IFRAME_HTML.replace(
          "</body>",
          '<script>throw new Error("uncaught but recovered");</script></body>',
        ),
      );
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      expect(captured).toMatchObject({
        status: "success",
        hasRenderError: false,
        hasUncaughtPageError: true,
      });

      const logs = await dbClient.snapshotLogs.findBySnapshot(snapshot!.id);
      expect(logs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            level: "error",
            message: expect.stringContaining("uncaught but recovered"),
          }),
        ]),
      );
    });

    test("captures every snapshot in a group using a single browser launch", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const snapshots = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-b" },
        ],
      });

      const { spy: launchSpy } = spyOnBrowserServers();

      await captureBuildGroup(
        mainBuild.id,
        captureConfiguration.browser,
        snapshots.map((snapshot) => snapshot.id),
      );

      expect(launchSpy).toHaveBeenCalledTimes(1);

      for (const snapshot of snapshots) {
        expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({
          status: "success",
          hasRenderError: false,
        });
      }
    });

    test("should render each story in a group the same as it would alone, whatever an earlier story left behind", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      // "story-leaves-state" leaves a global, like a mock or a module-level cache, and stored
      // state behind. A later story fails if it sees any of it.
      const iframeHtml = IFRAME_HTML.replace(
        "_render(payload) {",
        `_render(payload) {
          if (payload.storyId === "story-leaves-state") {
            window.__LEFTOVER__ = true;
            localStorage.setItem("leftover", "1");
            sessionStorage.setItem("leftover", "1");
            document.cookie = "leftover=1";
          } else if (
            window.__LEFTOVER__ ||
            localStorage.getItem("leftover") ||
            sessionStorage.getItem("leftover") ||
            document.cookie.includes("leftover")
          ) {
            for (const listener of this._l["storyErrored"] || []) {
              listener({ description: "rendered with state left by an earlier story" });
            }
          }`,
      );
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeHtml);
      const snapshots = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-leaves-state" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-b" },
        ],
      });

      await captureBuildGroup(
        mainBuild.id,
        captureConfiguration.browser,
        snapshots.map((snapshot) => snapshot.id),
      );

      for (const snapshot of snapshots) {
        expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({
          status: "success",
          hasRenderError: false,
        });
      }
    });

    test("should keep one document across a group's stories when the project turns the reload off", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await dbClient.projects.updateProject(mainBuild.projectId, { reloadBetweenSnapshots: false });
      // A later story fails if it still sees the global the first story left behind.
      const iframeHtml = IFRAME_HTML.replace(
        "_render(payload) {",
        `_render(payload) {
          if (payload.storyId === "story-leaves-state") {
            window.__LEFTOVER__ = true;
          } else if (window.__LEFTOVER__) {
            for (const listener of this._l["storyErrored"] || []) {
              listener({ description: "rendered with state left by an earlier story" });
            }
          }`,
      );
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeHtml);
      const [leavesState, later] = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-leaves-state" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [
        leavesState!.id,
        later!.id,
      ]);

      expect(await dbClient.snapshots.findById(leavesState!.id)).toMatchObject({
        hasRenderError: false,
      });
      expect(await dbClient.snapshots.findById(later!.id)).toMatchObject({
        hasRenderError: true,
      });
    });

    test("should share one document across a target's own viewports", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const iframeHtml = IFRAME_HTML.replace(
        "_render(payload) {",
        `_render(payload) {
          if (window.__RENDERED__) {
            for (const listener of this._l["storyErrored"] || []) {
              listener({ description: "rendered in the same document as an earlier viewport" });
            }
          }
          window.__RENDERED__ = true;`,
      );
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeHtml);
      const [narrow, medium, wide] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 375,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 768,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 1280,
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [
        narrow!.id,
        medium!.id,
        wide!.id,
      ]);

      expect(await dbClient.snapshots.findByBuild(mainBuild.id)).toEqual([
        expect.objectContaining({ viewportWidth: 375, status: "success", hasRenderError: false }),
        expect.objectContaining({ viewportWidth: 768, status: "success", hasRenderError: true }),
        expect.objectContaining({ viewportWidth: 1280, status: "success", hasRenderError: true }),
      ]);
    });

    test("should clear a target's cookies and web storage between its viewports", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const iframeHtml = IFRAME_HTML.replace(
        "_render(payload) {",
        `_render(payload) {
          if (
            localStorage.getItem("leftover") ||
            sessionStorage.getItem("leftover") ||
            document.cookie.includes("leftover")
          ) {
            for (const listener of this._l["storyErrored"] || []) {
              listener({ description: "rendered with state left by an earlier viewport" });
            }
          }
          localStorage.setItem("leftover", "1");
          sessionStorage.setItem("leftover", "1");
          document.cookie = "leftover=1";`,
      );
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeHtml);
      const [narrow, medium, wide] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 375,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 768,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 1280,
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [
        narrow!.id,
        medium!.id,
        wide!.id,
      ]);

      expect(await dbClient.snapshots.findByBuild(mainBuild.id)).toEqual([
        expect.objectContaining({ viewportWidth: 375, status: "success", hasRenderError: false }),
        expect.objectContaining({ viewportWidth: 768, status: "success", hasRenderError: false }),
        expect.objectContaining({ viewportWidth: 1280, status: "success", hasRenderError: false }),
      ]);
    });

    test("should pick a story's responsive image as it would alone, whatever an earlier story loaded", async ({
      mainBuild,
      featureBuild,
      captureConfiguration,
    }) => {
      // Each candidate is one colour, so the screenshot shows which one was picked.
      const solidPng = (width: number, background: RgbColor) =>
        sharp({ create: { width, height: 10, channels: 3, background } })
          .png()
          .toBuffer();
      const iframeHtml = IFRAME_HTML.replace(
        "_render(payload) {",
        `_render(payload) {
          document.body.insertAdjacentHTML(
            "afterbegin",
            '<img srcset="/small.png 400w, /large.png 1600w" sizes="100vw" style="position:fixed;inset:0;width:100vw;height:100vh">',
          );`,
      );
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeHtml, {
        "small.png": await solidPng(400, { r: 255, g: 0, b: 0 }),
        "large.png": await solidPng(1600, { r: 0, g: 0, b: 255 }),
      });
      const centerPixel = async (snapshotId: string) => {
        const { imagePath } = (await dbClient.snapshots.findById(snapshotId))!;
        const image = Buffer.concat(await (await storage.getFileStream(imagePath!)).toArray());
        const { data, info } = await sharp(image).raw().toBuffer({ resolveWithObject: true });
        const offset =
          (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * info.channels;
        return [...data.subarray(offset, offset + 3)];
      };

      // A wide story loads the large candidate, then a narrow one renders the same srcset.
      const [wide, narrow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 1600,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-b",
            viewportWidth: 400,
          },
        ],
      });
      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [wide!.id, narrow!.id]);
      const [alone] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-b",
            viewportWidth: 400,
          },
        ],
      });
      await captureBuildGroup(featureBuild.id, captureConfiguration.browser, [alone!.id]);

      expect(await centerPixel(wide!.id)).toEqual([0, 0, 255]);
      expect(await centerPixel(narrow!.id)).toEqual([255, 0, 0]);
      expect((await dbClient.snapshots.findById(narrow!.id))!.imageHash).toBe(
        (await dbClient.snapshots.findById(alone!.id))!.imageHash,
      );
    });

    test("downloads the storybook bundle once for a build split across capture groups", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const snapshots = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-b" },
        ],
      });

      const downloadSpy = vi.spyOn(storage, "getFileStream");

      for (const snapshot of snapshots) {
        await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot.id]);
      }

      expect(downloadSpy).toHaveBeenCalledTimes(1);

      for (const snapshot of snapshots) {
        expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({
          status: "success",
          hasRenderError: false,
        });
      }
    });

    test("captures the same story at multiple viewports in one group without a render error", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const snapshots = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 1280,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 768,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            viewportWidth: 375,
          },
        ],
      });

      await captureBuildGroup(
        mainBuild.id,
        captureConfiguration.browser,
        snapshots.map((snapshot) => snapshot.id),
      );

      for (const snapshot of snapshots) {
        expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({
          status: "success",
          hasRenderError: false,
        });
      }
    });

    test("marks only the failing snapshot as errored while the rest of the group still succeeds", async ({
      mainBuild,
      captureConfiguration,
      metrics,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [badSnapshot, goodSnapshot] = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-bad" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-good" },
        ],
      });

      vi.spyOn(storage, "uploadFile").mockRejectedValueOnce(new Error("simulated upload failure"));

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [
        badSnapshot!.id,
        goodSnapshot!.id,
      ]);

      expect(await dbClient.snapshots.findById(badSnapshot!.id)).toMatchObject({
        status: "error",
      });
      expect(await dbClient.snapshots.findById(goodSnapshot!.id)).toMatchObject({
        status: "success",
      });

      const body = await metrics.scrape();
      expect(body).toContain(
        'ovr_snapshots_captured_total{browser="chromium",outcome="success"} 1',
      );
      expect(body).toContain('ovr_snapshots_captured_total{browser="chromium",outcome="error"} 1');
      expect(body).toContain('ovr_snapshot_capture_duration_seconds_count{browser="chromium"} 1');
    });

    test("records how long each phase took, whether the page settled and how long it booted", async ({
      mainBuild,
      captureConfiguration,
      metrics,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const body = await metrics.scrape();
      expect(body).toContain(
        'ovr_snapshot_capture_phase_duration_seconds_count{browser="chromium",phase="boot"} 1',
      );
      expect(body).toContain(
        'ovr_snapshot_capture_phase_duration_seconds_count{browser="chromium",phase="render"} 1',
      );
      expect(body).toContain(
        'ovr_snapshot_capture_phase_duration_seconds_count{browser="chromium",phase="settle"} 1',
      );
      expect(body).toContain(
        'ovr_snapshot_capture_phase_duration_seconds_count{browser="chromium",phase="wait"} 1',
      );
      expect(body).toContain(
        'ovr_snapshot_capture_phase_duration_seconds_count{browser="chromium",phase="screenshot"} 1',
      );
      expect(body).toContain(
        'ovr_snapshot_capture_phase_duration_seconds_count{browser="chromium",phase="upload"} 1',
      );
      expect(body).toContain('ovr_snapshots_settled_total{outcome="quiet"} 1');
      // Once when the browser launches, and again at the snapshot's viewport.
      expect(body).toContain('ovr_capture_page_boot_duration_seconds_count{browser="chromium"} 2');
    });

    test("records how long a build waited for its first capture once when its groups start together", async ({
      mainBuild,
      captureConfiguration,
      metrics,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [first, second] = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-b" },
        ],
      });
      const queuedAt = Date.now() - 60_000;

      await Promise.all([
        captureBuildGroup(mainBuild.id, captureConfiguration.browser, [first!.id], { queuedAt }),
        captureBuildGroup(mainBuild.id, captureConfiguration.browser, [second!.id], { queuedAt }),
      ]);

      const body = await metrics.scrape();
      expect(body).toContain('ovr_build_capture_wait_seconds_count{size="under_100"} 1');
      expect(body).toContain('ovr_build_capture_wait_seconds_bucket{size="under_100",le="30"} 0');
      expect(body).toContain('ovr_build_capture_wait_seconds_bucket{size="under_100",le="60"} 0');
      expect(body).toContain('ovr_build_capture_wait_seconds_bucket{size="under_100",le="120"} 1');
    });

    test("skips a snapshot in the group that a previous attempt already captured successfully", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);
      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({
        status: "success",
      });

      const uploadSpy = vi.spyOn(storage, "uploadFile");

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(uploadSpy).not.toHaveBeenCalled();
    });

    test("creates the missing diff of a snapshot that a previous attempt marked as errored", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });
      await dbClient.snapshots.markErrored(snapshot!.id, "browser crashed");

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.diffs.findBySnapshot(snapshot!.id)).toMatchObject({
        processingStatus: "pending",
      });
    });

    test("keeps the build queued until its first snapshot starts capturing", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });
      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "queued",
        startedAt: null,
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.builds.findById(mainBuild.id)).toMatchObject({
        processingStatus: "processing",
        startedAt: expect.any(String),
      });
    });

    test("does no capture work for a queued group whose build has already errored", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "error", "Build timed out");

      const downloadSpy = vi.spyOn(storage, "getFileStream");
      const { spy: launchSpy } = spyOnBrowserServers();
      const uploadSpy = vi.spyOn(storage, "uploadFile");

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(downloadSpy).not.toHaveBeenCalled();
      expect(launchSpy).not.toHaveBeenCalled();
      expect(uploadSpy).not.toHaveBeenCalled();
      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({ status: "queued" });
      expect(await dbClient.diffs.findBySnapshot(snapshot!.id)).toBeUndefined();
    });

    test("skips snapshots the reaper errored once the build fails mid-group", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [first, second] = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-b" },
        ],
      });

      const updateStatus = dbClient.snapshots.updateStatus;
      const updateStatusSpy = vi
        .spyOn(dbClient.snapshots, "updateStatus")
        .mockImplementationOnce(async (id, status) => {
          const updated = await updateStatus(id, status);
          await dbClient.transaction(async (tx) => {
            await dbClient.snapshots.markUnfinishedAs(mainBuild.id, "error", tx);
            await dbClient.builds.updateProcessingStatus(mainBuild.id, "error", "timed out", tx);
          });
          return updated;
        });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [first!.id, second!.id]);

      expect(updateStatusSpy).toHaveBeenCalledTimes(1);
      expect(await dbClient.snapshots.findById(second!.id)).toMatchObject({ status: "error" });
      expect(await dbClient.diffs.findBySnapshot(second!.id)).toBeUndefined();
    });

    test("captures a snapshot requeued for a retry after the reaper errored it", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });
      await dbClient.transaction(async (tx) => {
        await dbClient.snapshots.markUnfinishedAs(mainBuild.id, "error", tx);
        await dbClient.builds.updateProcessingStatus(mainBuild.id, "error", "timed out", tx);
      });

      await dbClient.transaction(async (tx) => {
        await dbClient.snapshots.requeue(snapshot!.id, tx);
        await dbClient.builds.updateProcessingStatus(mainBuild.id, "processing", null, tx);
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({
        status: "success",
        captureAttempt: snapshot!.captureAttempt + 1,
      });
    });
  });

  describe("captureBuildGroup external requests", () => {
    const iframeWithRemoteImages = IFRAME_HTML.replace(
      "</body>",
      `<img src="http://images.invalid/a.png" />
      <img src="http://images.invalid/b.png" />
      <img src="http://fonts.invalid:8080/c.png" />
      </body>`,
    );

    const captureBlockedHostLogs = async (
      build: CaptureBuild,
      captureConfiguration: Viewport,
      externalRequestAllowlist: string[] | null,
    ) => {
      await uploadArtifactWithIframe(build.artifactPath, iframeWithRemoteImages);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: build.id,
            ...captureConfiguration,
            targetId: "story-a",
            externalRequestAllowlist,
          },
        ],
      });

      await captureBuildGroup(build.id, captureConfiguration.browser, [snapshot!.id], {
        externalRequestAllowlist,
      });

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      expect(captured).toMatchObject({ status: "success" });

      const logs = await dbClient.snapshotLogs.findBySnapshot(snapshot!.id);
      return logs.filter((log) => log.message.startsWith("Blocked requests"));
    };

    test("should not report blocked hosts when the snapshot doesn't block external requests", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      expect(await captureBlockedHostLogs(mainBuild, captureConfiguration, null)).toEqual([]);
    });

    test("should log one warning naming each blocked host", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const logs = await captureBlockedHostLogs(mainBuild, captureConfiguration, []);

      expect(logs).toEqual([
        expect.objectContaining({
          level: "warning",
          message: expect.stringContaining("fonts.invalid:8080, images.invalid."),
        }),
      ]);
    });

    test("should leave allowed hosts out of the warning", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const logs = await captureBlockedHostLogs(mainBuild, captureConfiguration, [
        "images.invalid",
      ]);

      expect(logs).toEqual([
        expect.objectContaining({
          message: expect.stringContaining("Blocked requests to fonts.invalid:8080."),
        }),
      ]);
    });
  });

  describe("captureBuildGroup page logs", () => {
    test("should keep the snapshot and the error it throws when the page floods the console", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(
        mainBuild.artifactPath,
        IFRAME_HTML.replace(
          'for (const listener of this._l["storyRendered"] || []) {',
          `for (let i = 0; i < 20000; i++) console.warn("render " + i);
          setTimeout(() => { throw new Error("thrown after the flood"); }, 0);
          for (const listener of this._l["storyRendered"] || []) {`,
        ),
      );
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({
        status: "success",
        hasUncaughtPageError: true,
      });
      const messages = (await dbClient.snapshotLogs.findBySnapshot(snapshot!.id)).map(
        (log) => log.message,
      );
      expect(messages).toHaveLength(1002);
      expect(messages).toContain("thrown after the flood");
      expect(messages).toContain("The page logged too much, so 19000 more logs were dropped.");
    }, 60_000);

    test("should record the cause of an error that wraps another", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });
      vi.spyOn(dbClient.snapshots, "updateCaptureResult").mockRejectedValue(
        new Error("Failed query: update snapshots", { cause: new Error("connection lost") }),
      );

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({
        status: "error",
        errorMessage: "connection lost",
      });
    }, 60_000);
  });

  describe("captureBuildGroup requests that never finish", () => {
    const iframeWithStoryImage = (src: string) =>
      IFRAME_HTML.replace(
        'for (const listener of this._l["storyRendered"] || []) {',
        `document.getElementById("storybook-root").innerHTML = '<img src="${src}" />';
        for (const listener of this._l["storyRendered"] || []) {`,
      );

    test("should log a warning naming the request and count it", async ({
      mainBuild,
      captureConfiguration,
      stuckImageUrl,
      metrics,
    }) => {
      vi.stubEnv("OVR_CAPTURE_REQUEST_TIMEOUT_MS", "1000");
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeWithStoryImage(stuckImageUrl));
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({
        status: "success",
      });
      expect(await dbClient.snapshotLogs.findBySnapshot(snapshot!.id)).toContainEqual(
        expect.objectContaining({
          level: "warning",
          message: `Requests to ${stuckImageUrl} never finished, so the screenshot may be missing them.`,
        }),
      );
      expect(await metrics.scrape()).toContain("ovr_capture_requests_abandoned_total 1");
    }, 60_000);

    test("should log a warning naming a request that started while the page was booting", async ({
      mainBuild,
      captureConfiguration,
      stuckImageUrl,
    }) => {
      vi.stubEnv("OVR_CAPTURE_REQUEST_TIMEOUT_MS", "1000");
      await dbClient.projects.updateProject(mainBuild.projectId, { reloadBetweenSnapshots: false });
      await uploadArtifactWithIframe(
        mainBuild.artifactPath,
        IFRAME_HTML.replace(
          "</body>",
          `<script>
            window.addEventListener("load", () => {
              document.body.style.backgroundImage = "url(${stuckImageUrl})";
              getComputedStyle(document.body).backgroundImage;
            });
          </script></body>`,
        ),
      );
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.snapshotLogs.findBySnapshot(snapshot!.id)).toContainEqual(
        expect.objectContaining({
          level: "warning",
          message: `Requests to ${stuckImageUrl} never finished, so the screenshot may be missing them.`,
        }),
      );
    }, 60_000);

    test("should stop waiting for a request after OVR_CAPTURE_REQUEST_TIMEOUT_MS", async ({
      mainBuild,
      captureConfiguration,
      stuckImageUrl,
      metrics,
    }) => {
      vi.stubEnv("OVR_CAPTURE_REQUEST_TIMEOUT_MS", "1000");
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeWithStoryImage(stuckImageUrl));
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await metrics.scrape()).toContain(
        'ovr_snapshot_capture_phase_duration_seconds_bucket{browser="chromium",phase="settle",le="2.5"} 1',
      );
    }, 60_000);
  });

  describe("captureBuildGroup settling", () => {
    test("should log a warning when the page never stops changing", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(
        mainBuild.artifactPath,
        IFRAME_HTML.replace(
          "</body>",
          `<script>
            setInterval(() => document.body.setAttribute("data-tick", String(Date.now())), 20);
          </script></body>`,
        ),
      );
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.snapshotLogs.findBySnapshot(snapshot!.id)).toContainEqual(
        expect.objectContaining({
          level: "warning",
          message:
            "The page was still loading or changing, so the screenshot may be missing part of it.",
        }),
      );
    });
  });

  describe("captureBuildGroup waitForTimeout", () => {
    const LATE_LOG = "late data loaded";
    const iframeWithLateLog = IFRAME_HTML.replace(
      "</body>",
      `<script>
        window.__STORYBOOK_ADDONS_CHANNEL__.on("storyFinished", () => {
          setTimeout(() => console.log(${JSON.stringify(LATE_LOG)}), 2000);
        });
      </script></body>`,
    );

    const captureLogs = async (
      mainBuild: CaptureBuild,
      captureConfiguration: CaptureConfiguration,
      waitForTimeout: number,
    ) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeWithLateLog);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            waitForTimeout,
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      expect(captured).toMatchObject({ status: "success", hasRenderError: false });
      return dbClient.snapshotLogs.findBySnapshot(snapshot!.id);
    };

    test("should take the screenshot before late-loading work finishes when no wait is set", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const logs = await captureLogs(mainBuild, captureConfiguration, 0);
      expect(logs.map((log) => log.message)).not.toContain(LATE_LOG);
    });

    test("should wait for the snapshot's waitForTimeout before taking the screenshot", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const logs = await captureLogs(mainBuild, captureConfiguration, 2500);
      expect(logs.map((log) => log.message)).toContain(LATE_LOG);
    });

    test("should count the snapshot's waitForTimeout in its capture duration", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, IFRAME_HTML);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            waitForTimeout: 300,
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      expect(captured?.captureDurationMs).toBeGreaterThanOrEqual(300);
    });
  });

  describe("captureBuildGroup screenshotStability", () => {
    const iframeWithEndlessCanvas = IFRAME_HTML.replace(
      "</body>",
      `<canvas id="pulse" width="100" height="100"></canvas>
      <script>
        const ctx = document.getElementById("pulse").getContext("2d");
        const draw = (now) => {
          ctx.clearRect(0, 0, 100, 100);
          ctx.fillRect(0, 0, 50 + Math.sin(now / 50) * 50, 100);
          requestAnimationFrame(draw);
        };
        requestAnimationFrame(draw);
      </script></body>`,
    );

    const captureLogs = async (
      mainBuild: NonNullable<BuildDbSchema>,
      captureConfiguration: Viewport,
      screenshotStability: "auto" | "off",
    ) => {
      await uploadArtifactWithIframe(mainBuild.artifactPath, iframeWithEndlessCanvas);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            screenshotStability,
          },
        ],
      });

      await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({
        status: "success",
      });
      return dbClient.snapshotLogs.findBySnapshot(snapshot!.id);
    };

    test("should warn when a story's screenshot never stops changing", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const logs = await captureLogs(mainBuild, captureConfiguration, "auto");

      expect(logs).toContainEqual(
        expect.objectContaining({
          level: "warning",
          message: expect.stringContaining("The screenshot kept changing"),
        }),
      );
    });

    test("should take a single screenshot without a warning when it's off", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const logs = await captureLogs(mainBuild, captureConfiguration, "off");

      expect(logs.map((log) => log.message)).not.toContainEqual(
        expect.stringContaining("The screenshot kept changing"),
      );
    });
  });

  describe("captureBuildGroup reducedMotion", () => {
    // The page is blue only if the media query matched when the document was parsed, so before
    // its first frame. Otherwise it's red, with a box sliding endlessly.
    const iframeWithMotion = IFRAME_HTML.replace(
      "<body>",
      `<body>
      <style>
        @keyframes slide { to { transform: translateX(300px); } }
        body { background: rgb(255, 0, 0); }
        #box { width: 100px; height: 100px; margin: 200px; background: #000; animation: slide 1s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          #box { animation: none; }
          .reduced-at-load body { background: rgb(0, 0, 255); }
        }
      </style>
      <div id="box"></div>
      <script>
        document.documentElement.classList.toggle(
          "reduced-at-load",
          matchMedia("(prefers-reduced-motion: reduce)").matches,
        );
      </script>`,
    );

    const topLeftColor = async (snapshotId: string) => {
      const { imagePath } = (await dbClient.snapshots.findById(snapshotId))!;
      const image = Buffer.concat(await (await storage.getFileStream(imagePath!)).toArray());
      const pixel = sharp(image).extract({ left: 0, top: 0, width: 1, height: 1 });
      return [...(await pixel.removeAlpha().raw().toBuffer())];
    };

    test.for([
      { reducedMotion: true, color: [0, 0, 255] },
      { reducedMotion: false, color: [255, 0, 0] },
    ] as const)(
      "should capture with reducedMotion $reducedMotion from the first frame",
      async ({ reducedMotion, color }, { mainBuild, captureConfiguration, metrics }) => {
        await uploadArtifactWithIframe(mainBuild.artifactPath, iframeWithMotion);
        // The size the page boots at, so only reducedMotion could make it load again.
        const [snapshot] = await dbClient.snapshots.createMany({
          values: [
            {
              buildId: mainBuild.id,
              ...captureConfiguration,
              viewportWidth: 1280,
              viewportHeight: 720,
              targetId: "story-a",
              reducedMotion,
            },
          ],
        });

        await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [snapshot!.id]);

        expect(await topLeftColor(snapshot!.id)).toEqual(color);
        expect(await metrics.scrape()).toContain(
          'ovr_capture_page_boot_duration_seconds_count{browser="chromium"} 1',
        );
      },
    );

    test.for([true, false])(
      "should give each story in a group its own reducedMotion, with reloadBetweenSnapshots %s",
      async (reloadBetweenSnapshots, { mainBuild, captureConfiguration }) => {
        await dbClient.projects.updateProject(mainBuild.projectId, { reloadBetweenSnapshots });
        await uploadArtifactWithIframe(mainBuild.artifactPath, iframeWithMotion);
        const [before, reduced, after] = await dbClient.snapshots.createMany({
          values: [
            { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-a" },
            {
              buildId: mainBuild.id,
              ...captureConfiguration,
              targetId: "story-b",
              reducedMotion: true,
            },
            { buildId: mainBuild.id, ...captureConfiguration, targetId: "story-c" },
          ],
        });

        await captureBuildGroup(mainBuild.id, captureConfiguration.browser, [
          before!.id,
          reduced!.id,
          after!.id,
        ]);

        expect(await topLeftColor(before!.id)).toEqual([255, 0, 0]);
        expect(await topLeftColor(reduced!.id)).toEqual([0, 0, 255]);
        expect(await topLeftColor(after!.id)).toEqual([255, 0, 0]);
      },
    );
  });

  describe("diffSnapshot", () => {
    test("errors a pending diff without comparing pixels when its build has already errored", async ({
      featureBuild,
      captureConfiguration,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            status: "success",
            imagePath: `builds/${featureBuild.id}/snapshots/never-uploaded.png`,
          },
        ],
      });
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });
      await dbClient.builds.updateProcessingStatus(featureBuild.id, "error", "Build timed out");

      const downloadSpy = vi.spyOn(storage, "getFileStream");

      await diffSnapshot(snapshot!.id, diff!.id);

      expect(downloadSpy).not.toHaveBeenCalled();
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ processingStatus: "error" });
      expect(await dbClient.builds.findById(featureBuild.id)).toMatchObject({
        processingStatus: "error",
      });
      expect(await dbClient.buildSnapshotCounts.findByBuild(featureBuild.id)).toEqual([
        { status: "error", count: 1 },
      ]);
    });

    test("should ask a reviewer to approve the story when it has never been approved before, and move the build toward done once every story has a verdict", async ({
      featureBuild,
      captureConfiguration,
      connection,
      metrics,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            status: "success",
            imagePath: `builds/${featureBuild.id}/snapshots/no-baseline.png`,
          },
        ],
      });
      await uploadPng(snapshot!.imagePath!, 255);
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

      await diffSnapshot(snapshot!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "needs_review",
        pixelDiffCount: null,
      });

      const worker = new Worker(QueueName.BUILD_FINALIZE, async (job) => job.data, { connection });
      try {
        await new Promise((resolve, reject) => {
          worker.on("completed", resolve);
          worker.on("failed", (_job, error) => reject(error));
        });
      } finally {
        await worker.close();
      }

      expect(await metrics.scrape()).toContain('ovr_diffs_compared_total{result="new"} 1');
    });

    test("should approve a story automatically, with nothing for a reviewer to do, when it renders the same as the approved baseline", async ({
      featureBuild,
      project,
      captureConfiguration,
      metrics,
    }) => {
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline.png`;
      const capturePath = `builds/${featureBuild.id}/snapshots/capture.png`;
      await uploadPng(baselinePath, 255);
      await uploadPng(capturePath, 255);

      const [baselineSnapshot, captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            status: "success",
            imagePath: baselinePath,
          },
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-a",
            status: "success",
            imagePath: capturePath,
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-a",
        snapshotId: baselineSnapshot!.id,
        approvedBy: featureBuild.createdBy,
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "unchanged",
        pixelDiffCount: 0,
        diffPercent: 0,
      });

      expect(await metrics.scrape()).toContain('ovr_diffs_compared_total{result="unchanged"} 1');
    });

    test("should approve a story without reading either screenshot when its image hash matches the approved baseline", async ({
      featureBuild,
      project,
      captureConfiguration,
    }) => {
      const imageHash = createHash("sha256").update("identical screenshot").digest("hex");

      const [baselineSnapshot, captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-hash",
            status: "success",
            imagePath: `builds/${featureBuild.id}/snapshots/missing-baseline.png`,
            imageHash,
          },
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-hash",
            status: "success",
            imagePath: `builds/${featureBuild.id}/snapshots/missing-capture.png`,
            imageHash,
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-hash",
        snapshotId: baselineSnapshot!.id,
        approvedBy: featureBuild.createdBy,
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "unchanged",
        pixelDiffCount: 0,
        diffPercent: 0,
        diffImagePath: null,
      });
      expect(await dbClient.snapshots.findById(captureSnapshotRow!.id)).toMatchObject({
        baselineSnapshotId: baselineSnapshot!.id,
      });
    });

    test("saves a diff image for a story that renders within the diff threshold of the approved baseline", async ({
      featureBuild,
      project,
      captureConfiguration,
    }) => {
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline-speckle.png`;
      const capturePath = `builds/${featureBuild.id}/snapshots/capture-speckle.png`;
      await uploadSpeckledPng(baselinePath, 0, 0);
      await uploadSpeckledPng(capturePath, 0, 255);

      const [baselineSnapshot, captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-speckle",
            status: "success",
            imagePath: baselinePath,
          },
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-speckle",
            status: "success",
            imagePath: capturePath,
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-speckle",
        snapshotId: baselineSnapshot!.id,
        approvedBy: featureBuild.createdBy,
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      const result = await dbClient.diffs.findById(diff!.id);
      expect(result).toMatchObject({ processingStatus: "success", reviewStatus: "unchanged" });
      expect(result!.pixelDiffCount).toBeGreaterThan(0);
      expect(result!.diffImagePath).toBe(
        `${featureBuild.projectId}/builds/${featureBuild.id}/diffs/${diff!.id}.png`,
      );

      const diffImage = await storage.getFileStream(result!.diffImagePath!);
      expect(diffImage).toBeDefined();
    });

    test("should ask a reviewer to approve a story and show them what changed when it renders differently from the approved baseline", async ({
      featureBuild,
      project,
      captureConfiguration,
      metrics,
    }) => {
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline-2.png`;
      const capturePath = `builds/${featureBuild.id}/snapshots/capture-2.png`;
      await uploadPng(baselinePath, 0);
      await uploadPng(capturePath, 255);

      const [baselineSnapshot, captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-b",
            status: "success",
            imagePath: baselinePath,
          },
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-b",
            status: "success",
            imagePath: capturePath,
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-b",
        snapshotId: baselineSnapshot!.id,
        approvedBy: featureBuild.createdBy,
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      const result = await dbClient.diffs.findById(diff!.id);
      expect(result).toMatchObject({ processingStatus: "success", reviewStatus: "needs_review" });
      expect(result!.diffImagePath).toBe(
        `${featureBuild.projectId}/builds/${featureBuild.id}/diffs/${diff!.id}.png`,
      );
      const baselineDiffImagePath = `${featureBuild.projectId}/builds/${featureBuild.id}/diffs/${diff?.id}-baseline.png`;
      expect(result?.baselineDiffImagePath).toBe(baselineDiffImagePath);
      expect(result!.pixelDiffCount).toBeGreaterThan(0);

      const diffImage = await storage.getFileStream(result!.diffImagePath!);
      expect(diffImage).toBeDefined();
      const baselineDiffImage = await storage.getFileStream(baselineDiffImagePath);
      expect(baselineDiffImage).toBeDefined();

      expect(await metrics.scrape()).toContain('ovr_diffs_compared_total{result="changed"} 1');
    });

    test("should read the layout of an older baseline from a later capture that looks the same for a smart diff", async ({
      featureBuild,
      user,
      project,
      captureConfiguration,
    }) => {
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline-without-layout.png`;
      const identicalPath = `builds/${featureBuild.id}/snapshots/identical-with-layout.png`;
      const capturePath = `builds/${featureBuild.id}/snapshots/capture-with-layout.png`;
      const layout: Layout = {
        version: LAYOUT_VERSION,
        width: 2,
        height: 2,
        canvas: 0xffffffff,
        truncated: false,
        boxes: [],
      };
      await uploadPng(baselinePath, 0);
      await uploadPng(identicalPath, 0);
      await uploadPng(capturePath, 255);
      await storage.uploadFile(
        layoutPathFor(identicalPath),
        encodeLayout(layout),
        "application/gzip",
      );
      await storage.uploadFile(
        layoutPathFor(capturePath),
        encodeLayout(layout),
        "application/gzip",
      );

      const [baselineSnapshot, , captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [baselinePath, identicalPath, capturePath].map((imagePath) => ({
          buildId: featureBuild.id,
          ...captureConfiguration,
          targetId: "story-older-baseline",
          status: "success" as const,
          imagePath,
          imageHash: imagePath === capturePath ? "changed" : "unchanged",
        })),
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-older-baseline",
        snapshotId: baselineSnapshot!.id,
        approvedBy: user.id,
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });
      const downloadSpy = vi.spyOn(storage, "getFileStream");

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "needs_review",
      });
      expect(downloadSpy).toHaveBeenCalledWith(layoutPathFor(identicalPath));
    });

    test("compares later captures against an approved baseline without downloading it again", async ({
      featureBuild,
      captureConfiguration,
      approveBaseline,
    }) => {
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline-cached.png`;
      await uploadPng(baselinePath, 0);
      await approveBaseline({
        build: featureBuild,
        targetId: "story-cached",
        imagePath: baselinePath,
      });

      const download = vi.spyOn(storage, "getFileStream");

      for (const fill of [128, 255]) {
        const capturePath = `builds/${featureBuild.id}/snapshots/capture-${fill}.png`;
        await uploadPng(capturePath, fill);
        const [snapshot] = await dbClient.snapshots.createMany({
          values: [
            {
              buildId: featureBuild.id,
              ...captureConfiguration,
              targetId: "story-cached",
              status: "success",
              imagePath: capturePath,
            },
          ],
        });
        const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

        await diffSnapshot(snapshot!.id, diff!.id);

        expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
          processingStatus: "success",
          reviewStatus: "needs_review",
        });
      }

      expect(download.mock.calls.filter(([path]) => path === baselinePath)).toHaveLength(1);
    });

    test("should not hold on to memory as stories that changed keep getting diffed", async ({
      featureBuild,
      captureConfiguration,
      approveBaseline,
    }) => {
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline-large.png`;
      const capturePath = `builds/${featureBuild.id}/snapshots/capture-large.png`;
      await uploadPng(baselinePath, 0, 1280, 1600);
      await uploadPng(capturePath, 255, 1280, 1600);
      await approveBaseline({
        build: featureBuild,
        targetId: "story-large",
        imagePath: baselinePath,
      });
      const snapshots = await dbClient.snapshots.createMany({
        values: Array.from({ length: 30 }, () => ({
          buildId: featureBuild.id,
          ...captureConfiguration,
          targetId: "story-large",
          status: "success" as const,
          imagePath: capturePath,
        })),
      });
      const diffs = await Promise.all(
        snapshots.map((snapshot) => dbClient.diffs.create({ snapshotId: snapshot.id })),
      );
      const rssBefore = process.memoryUsage().rss;

      await Promise.all(diffs.map((diff) => diffSnapshot(diff!.snapshotId, diff!.id)));

      expect(process.memoryUsage().rss - rssBefore).toBeLessThan(200 * 1024 ** 2);
    }, 60_000);

    test("diffs a story this worker just captured without downloading its screenshot", async ({
      featureBuild,
      captureConfiguration,
      approveBaseline,
    }) => {
      await uploadArtifactWithIframe(featureBuild.artifactPath, IFRAME_HTML);
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline-fresh.png`;
      await uploadPng(baselinePath, 0);
      await approveBaseline({ build: featureBuild, targetId: "story-a", imagePath: baselinePath });
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: featureBuild.id, ...captureConfiguration, targetId: "story-a" }],
      });

      await captureBuildGroup(featureBuild.id, captureConfiguration.browser, [snapshot!.id]);

      const captured = await dbClient.snapshots.findById(snapshot!.id);
      const diff = await dbClient.diffs.findBySnapshot(snapshot!.id);
      const download = vi.spyOn(storage, "getFileStream");

      await diffSnapshot(snapshot!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "needs_review",
      });
      expect(download).not.toHaveBeenCalledWith(captured!.imagePath);
    });

    test("fails the diff when a screenshot cannot be decoded, so the job is retried", async ({
      featureBuild,
      captureConfiguration,
      approveBaseline,
    }) => {
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline-corrupt.png`;
      const capturePath = `builds/${featureBuild.id}/snapshots/capture-corrupt.png`;
      await uploadPng(baselinePath, 0);
      await storage.uploadFile(capturePath, Buffer.from("not a png"), "image/png");
      await approveBaseline({
        build: featureBuild,
        targetId: "story-corrupt",
        imagePath: baselinePath,
      });
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-corrupt",
            status: "success",
            imagePath: capturePath,
          },
        ],
      });
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

      await expect(diffSnapshot(snapshot!.id, diff!.id)).rejects.toThrow();

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "pending",
      });
    });

    test("diffs against a differently-sized baseline instead of skipping the comparison", async ({
      featureBuild,
      project,
      captureConfiguration,
    }) => {
      const baselinePath = `builds/${featureBuild.id}/snapshots/baseline-3.png`;
      const capturePath = `builds/${featureBuild.id}/snapshots/capture-3.png`;
      await uploadPng(baselinePath, 255, 2, 4);
      await uploadPng(capturePath, 255, 2, 2);

      const [baselineSnapshot, captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-sized",
            status: "success",
            imagePath: baselinePath,
          },
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-sized",
            status: "success",
            imagePath: capturePath,
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-sized",
        snapshotId: baselineSnapshot!.id,
        approvedBy: featureBuild.createdBy,
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      const result = await dbClient.diffs.findById(diff!.id);
      expect(result).toMatchObject({ processingStatus: "success", reviewStatus: "needs_review" });
      expect(await dbClient.snapshots.findById(captureSnapshotRow!.id)).toMatchObject({
        baselineSnapshotId: baselineSnapshot!.id,
      });
      expect(result!.pixelDiffCount).toBeGreaterThan(0);
      expect(result!.diffImagePath).toBe(
        `${featureBuild.projectId}/builds/${featureBuild.id}/diffs/${diff!.id}.png`,
      );
    });

    test("promotes the baseline and skips review entirely for a main-branch build with no prior baseline", async ({
      mainBuild,
      project,
      captureConfiguration,
      metrics,
    }) => {
      const capturePath = `builds/${mainBuild.id}/snapshots/main-no-baseline.png`;
      await uploadPng(capturePath, 255);

      const [captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-c",
            status: "success",
            imagePath: capturePath,
          },
        ],
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "auto_approved",
        pixelDiffCount: null,
      });

      const baseline = await dbClient.baselines.find({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-c",
      });
      expect(baseline?.snapshotId).toBe(captureSnapshotRow!.id);

      expect(await metrics.scrape()).toContain('ovr_diffs_compared_total{result="new"} 1');
    });

    test("promotes the baseline and skips review for a main-branch build even when the diff is large", async ({
      mainBuild,
      project,
      captureConfiguration,
      metrics,
    }) => {
      const baselinePath = `builds/${mainBuild.id}/snapshots/main-baseline.png`;
      const capturePath = `builds/${mainBuild.id}/snapshots/main-capture.png`;
      await uploadPng(baselinePath, 0);
      await uploadPng(capturePath, 255);

      const [baselineSnapshot, captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-d",
            status: "success",
            imagePath: baselinePath,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-d",
            status: "success",
            imagePath: capturePath,
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-d",
        snapshotId: baselineSnapshot!.id,
        approvedBy: mainBuild.createdBy,
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      const result = await dbClient.diffs.findById(diff!.id);
      expect(result).toMatchObject({
        processingStatus: "success",
        reviewStatus: "auto_approved",
      });
      expect(result!.pixelDiffCount).toBeGreaterThan(0);
      expect(result!.diffImagePath).toBe(
        `${mainBuild.projectId}/builds/${mainBuild.id}/diffs/${diff!.id}.png`,
      );

      const baseline = await dbClient.baselines.find({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-d",
      });
      expect(baseline?.snapshotId).toBe(captureSnapshotRow!.id);

      expect(await metrics.scrape()).toContain('ovr_diffs_compared_total{result="changed"} 1');
    });

    test("promotes the baseline and saves a diff image for a main-branch build whose diff is below the review threshold", async ({
      mainBuild,
      project,
      captureConfiguration,
    }) => {
      const baselinePath = `builds/${mainBuild.id}/snapshots/main-baseline-speckle.png`;
      const capturePath = `builds/${mainBuild.id}/snapshots/main-capture-speckle.png`;
      await uploadSpeckledPng(baselinePath, 0, 0);
      await uploadSpeckledPng(capturePath, 0, 255);

      const [baselineSnapshot, captureSnapshotRow] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-e",
            status: "success",
            imagePath: baselinePath,
          },
          {
            buildId: mainBuild.id,
            ...captureConfiguration,
            targetId: "story-e",
            status: "success",
            imagePath: capturePath,
          },
        ],
      });
      await dbClient.baselines.upsert({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-e",
        snapshotId: baselineSnapshot!.id,
        approvedBy: mainBuild.createdBy,
      });
      const diff = await dbClient.diffs.create({ snapshotId: captureSnapshotRow!.id });

      await diffSnapshot(captureSnapshotRow!.id, diff!.id);

      const result = await dbClient.diffs.findById(diff!.id);
      expect(result).toMatchObject({ processingStatus: "success", reviewStatus: "unchanged" });
      expect(result!.pixelDiffCount).toBeGreaterThan(0);
      expect(result!.diffImagePath).toBe(
        `${mainBuild.projectId}/builds/${mainBuild.id}/diffs/${diff!.id}.png`,
      );

      const baseline = await dbClient.baselines.find({
        projectId: project.id,
        ...captureConfiguration,
        targetId: "story-e",
      });
      expect(baseline?.snapshotId).toBe(captureSnapshotRow!.id);
    });

    test("marks the diff as errored without comparing pixels when the snapshot failed to render", async ({
      featureBuild,
      captureConfiguration,
      metrics,
    }) => {
      const capturePath = `builds/${featureBuild.id}/snapshots/render-error.png`;
      await uploadPng(capturePath, 255);

      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-render-error",
            status: "success",
            imagePath: capturePath,
            hasRenderError: true,
          },
        ],
      });
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

      await diffSnapshot(snapshot!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "error",
        reviewStatus: "not_required",
        pixelDiffCount: null,
      });

      const body = await metrics.scrape();
      expect(body).toContain('ovr_diffs_compared_total{result="render_error"} 1');
      expect(body).not.toContain('ovr_diffs_compared_total{result="error"}');
    });

    test("marks the diff as errored without comparing pixels when the snapshot failed to capture", async ({
      featureBuild,
      captureConfiguration,
      metrics,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: featureBuild.id,
            ...captureConfiguration,
            targetId: "story-capture-error",
            status: "error",
          },
        ],
      });
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

      await diffSnapshot(snapshot!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        processingStatus: "error",
        pixelDiffCount: null,
      });

      const body = await metrics.scrape();
      expect(body).toContain('ovr_diffs_compared_total{result="error"} 1');
      expect(body).not.toContain('ovr_diffs_compared_total{result="render_error"}');
    });
    test.for([
      { kind: "capture", failure: { status: "error" as const } },
      {
        kind: "render",
        failure: {
          status: "success" as const,
          imagePath: "builds/b/snapshots/render-error.png",
          hasRenderError: true,
        },
      },
    ])(
      "records the baseline a snapshot that failed to $kind was compared against",
      async ({ failure }, { featureBuild, captureConfiguration, project }) => {
        const [baselineSnapshot, failed] = await dbClient.snapshots.createMany({
          values: [
            {
              buildId: featureBuild.id,
              ...captureConfiguration,
              targetId: "story-failed",
              status: "success",
              imagePath: `builds/${featureBuild.id}/snapshots/baseline.png`,
            },
            {
              buildId: featureBuild.id,
              ...captureConfiguration,
              targetId: "story-failed",
              ...failure,
            },
          ],
        });
        await dbClient.baselines.upsert({
          projectId: project.id,
          ...captureConfiguration,
          targetId: "story-failed",
          snapshotId: baselineSnapshot!.id,
          approvedBy: featureBuild.createdBy,
        });
        const diff = await dbClient.diffs.create({ snapshotId: failed!.id });

        await diffSnapshot(failed!.id, diff!.id);

        expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
          processingStatus: "error",
        });
        expect(await dbClient.snapshots.findById(failed!.id)).toMatchObject({
          baselineSnapshotId: baselineSnapshot!.id,
        });
      },
    );
  });

  describe("diffSnapshot on a branch cut before main changed a target", () => {
    test("should not show main's later change as the branch's own", async ({ captureAndDiff }) => {
      const cut = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-01T00:00:00.000Z" },
        0,
      );
      await captureAndDiff({ branch: "main", createdAt: "2026-01-02T00:00:00.000Z" }, 255);

      const branch = await captureAndDiff(
        { branch: "feature/x", createdAt: "2026-01-03T00:00:00.000Z", baseBuildId: cut.build.id },
        0,
      );

      expect(await dbClient.diffs.findById(branch.diff.id)).toMatchObject({
        reviewStatus: "unchanged",
      });
      expect(await dbClient.snapshots.findById(branch.snapshot.id)).toMatchObject({
        baselineSnapshotId: cut.snapshot.id,
      });
    });

    test("should still show a change the branch made itself", async ({ captureAndDiff }) => {
      const cut = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-01T00:00:00.000Z" },
        0,
      );
      await captureAndDiff({ branch: "main", createdAt: "2026-01-02T00:00:00.000Z" }, 255);

      const branch = await captureAndDiff(
        { branch: "feature/x", createdAt: "2026-01-03T00:00:00.000Z", baseBuildId: cut.build.id },
        128,
      );

      expect(await dbClient.diffs.findById(branch.diff.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
      expect(await dbClient.snapshots.findById(branch.snapshot.id)).toMatchObject({
        baselineSnapshotId: cut.snapshot.id,
      });
    });

    test("should compare against main's latest when the branch has no merge base", async ({
      captureAndDiff,
    }) => {
      await captureAndDiff({ branch: "main", createdAt: "2026-01-01T00:00:00.000Z" }, 0);
      const latest = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-02T00:00:00.000Z" },
        255,
      );

      const branch = await captureAndDiff(
        { branch: "feature/x", createdAt: "2026-01-03T00:00:00.000Z" },
        0,
      );

      expect(await dbClient.diffs.findById(branch.diff.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
      expect(await dbClient.snapshots.findById(branch.snapshot.id)).toMatchObject({
        baselineSnapshotId: latest.snapshot.id,
      });
    });

    test("should compare against main's latest once the merge-base build is purged", async ({
      project,
      user,
      captureConfiguration,
      captureAndDiff,
    }) => {
      const cut = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-01T00:00:00.000Z" },
        0,
      );
      const latest = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-02T00:00:00.000Z" },
        255,
      );
      const branchBuild = await dbClient.builds.create({
        projectId: project.id,
        branch: "feature/x",
        commitSha: "b".repeat(40),
        createdAt: "2026-01-03T00:00:00.000Z",
        baseBuildId: cut.build.id,
        artifactPath: "builds/artifact",
        createdBy: user.id,
      });
      const imagePath = `builds/${branchBuild!.id}/snapshots/target-a.png`;
      await uploadPng(imagePath, 0);
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [
          {
            buildId: branchBuild!.id,
            ...captureConfiguration,
            targetId: "target-a",
            status: "success",
            imagePath,
          },
        ],
      });
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

      await dbClient.transaction((tx) => dbClient.builds.removeMany(tx, [cut.build.id]));
      await diffSnapshot(snapshot!.id, diff!.id);

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
      expect(await dbClient.snapshots.findById(snapshot!.id)).toMatchObject({
        baselineSnapshotId: latest.snapshot.id,
      });
    });
  });

  describe("diffSnapshot on a stacked build", () => {
    test("should compare against the baseline chosen for the snapshot", async ({
      captureAndDiff,
    }) => {
      const main = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-01T00:00:00.000Z" },
        0,
      );
      const parent = await captureAndDiff(
        { branch: "a", createdAt: "2026-01-02T00:00:00.000Z", baseBuildId: main.build.id },
        255,
      );

      const stacked = await captureAndDiff(
        {
          branch: "b",
          createdAt: "2026-01-03T00:00:00.000Z",
          baseBuildId: main.build.id,
          comparedWith: { buildId: parent.build.id, baselineSnapshotId: parent.snapshot.id },
        },
        255,
      );

      expect(await dbClient.diffs.findById(stacked.diff.id)).toMatchObject({
        reviewStatus: "unchanged",
      });
    });

    test("should need review when the parent build has no snapshot of the target", async ({
      captureAndDiff,
    }) => {
      const main = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-01T00:00:00.000Z" },
        0,
      );

      const stacked = await captureAndDiff(
        {
          branch: "b",
          createdAt: "2026-01-03T00:00:00.000Z",
          baseBuildId: main.build.id,
          comparedWith: { buildId: main.build.id, baselineSnapshotId: null },
        },
        0,
      );

      expect(await dbClient.diffs.findById(stacked.diff.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
      expect(await dbClient.snapshots.findById(stacked.snapshot.id)).toMatchObject({
        baselineSnapshotId: null,
      });
    });
  });

  describe("diffSnapshot on a main-branch rebuild", () => {
    test("should still auto-approve a change the rebuilt build made", async ({
      captureAndDiff,
    }) => {
      const before = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-01T00:00:00.000Z" },
        0,
      );
      const source = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-02T00:00:00.000Z" },
        255,
      );

      const rebuild = await captureAndDiff(
        {
          branch: "main",
          createdAt: "2026-01-03T00:00:00.000Z",
          commitSha: source.build.commitSha,
        },
        255,
      );

      expect(await dbClient.diffs.findById(rebuild.diff.id)).toMatchObject({
        reviewStatus: "auto_approved",
        diffPercent: 100,
      });
      expect(await dbClient.snapshots.findById(rebuild.snapshot.id)).toMatchObject({
        baselineSnapshotId: before.snapshot.id,
      });
    });

    test("should still auto-approve a target the rebuilt build added", async ({
      captureAndDiff,
    }) => {
      const source = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-02T00:00:00.000Z" },
        255,
      );

      const rebuild = await captureAndDiff(
        {
          branch: "main",
          createdAt: "2026-01-03T00:00:00.000Z",
          commitSha: source.build.commitSha,
        },
        255,
      );

      expect(await dbClient.diffs.findById(rebuild.diff.id)).toMatchObject({
        reviewStatus: "auto_approved",
      });
      expect(await dbClient.snapshots.findById(rebuild.snapshot.id)).toMatchObject({
        baselineSnapshotId: null,
      });
    });

    test("should keep a target the rebuilt build left alone unchanged", async ({
      captureAndDiff,
    }) => {
      await captureAndDiff({ branch: "main", createdAt: "2026-01-01T00:00:00.000Z" }, 255);
      const source = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-02T00:00:00.000Z" },
        255,
      );

      const rebuild = await captureAndDiff(
        {
          branch: "main",
          createdAt: "2026-01-03T00:00:00.000Z",
          commitSha: source.build.commitSha,
        },
        255,
      );

      expect(await dbClient.diffs.findById(rebuild.diff.id)).toMatchObject({
        reviewStatus: "unchanged",
      });
    });

    test("should keep auto-approving when the rebuild is rebuilt", async ({ captureAndDiff }) => {
      const before = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-01T00:00:00.000Z" },
        0,
      );
      const source = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-02T00:00:00.000Z" },
        255,
      );
      const rebuild = { branch: "main", commitSha: source.build.commitSha };
      await captureAndDiff({ ...rebuild, createdAt: "2026-01-03T00:00:00.000Z" }, 255);

      const second = await captureAndDiff(
        { ...rebuild, createdAt: "2026-01-04T00:00:00.000Z" },
        255,
      );

      expect(await dbClient.diffs.findById(second.diff.id)).toMatchObject({
        reviewStatus: "auto_approved",
      });
      expect(await dbClient.snapshots.findById(second.snapshot.id)).toMatchObject({
        baselineSnapshotId: before.snapshot.id,
      });
    });

    test("should not change what a branch cut at the rebuilt build compares against", async ({
      captureAndDiff,
    }) => {
      await captureAndDiff({ branch: "main", createdAt: "2026-01-01T00:00:00.000Z" }, 0);
      const source = await captureAndDiff(
        { branch: "main", createdAt: "2026-01-02T00:00:00.000Z" },
        255,
      );
      const rebuild = await captureAndDiff(
        {
          branch: "main",
          createdAt: "2026-01-03T00:00:00.000Z",
          commitSha: source.build.commitSha,
        },
        255,
      );

      const branch = await captureAndDiff(
        {
          branch: "feature/x",
          createdAt: "2026-01-04T00:00:00.000Z",
          baseBuildId: source.build.id,
        },
        255,
      );

      expect(await dbClient.diffs.findById(branch.diff.id)).toMatchObject({
        reviewStatus: "unchanged",
      });
      expect(await dbClient.snapshots.findById(branch.snapshot.id)).toMatchObject({
        baselineSnapshotId: rebuild.snapshot.id,
      });
    });
  });

  describe("snapshot variants", () => {
    test("groups a main-branch capture that returns to an earlier look with that earlier capture", async ({
      mainBuild,
      captureConfiguration,
      user,
    }) => {
      await enableFlakyDetection(user.id);

      const first = await diffCapture(mainBuild, captureConfiguration, "story-flip", (path) =>
        uploadPng(path, 0),
      );
      const second = await diffCapture(mainBuild, captureConfiguration, "story-flip", (path) =>
        uploadPng(path, 255),
      );
      const third = await diffCapture(mainBuild, captureConfiguration, "story-flip", (path) =>
        uploadPng(path, 0),
      );

      expect(first.variantId).not.toBeNull();
      expect(second.variantId).not.toBeNull();
      expect(second.variantId).not.toBe(first.variantId);
      expect(third.variantId).toBe(first.variantId);
    });

    test("groups a main-branch capture with an earlier look it matches within the diff threshold, even when the pixels are not identical", async ({
      mainBuild,
      captureConfiguration,
      user,
    }) => {
      await enableFlakyDetection(user.id);

      const first = await diffCapture(mainBuild, captureConfiguration, "story-noise", (path) =>
        uploadSpeckledPng(path, 0, 0),
      );
      await diffCapture(mainBuild, captureConfiguration, "story-noise", (path) =>
        uploadSpeckledPng(path, 255, 255),
      );
      const third = await diffCapture(mainBuild, captureConfiguration, "story-noise", (path) =>
        uploadSpeckledPng(path, 0, 255),
      );

      expect(third.imageHash).not.toBe(first.imageHash);
      expect(third.variantId).toBe(first.variantId);
    });

    test("does not mark a feature-branch change that matches a look the story had earlier on main", async ({
      mainBuild,
      featureBuild,
      captureConfiguration,
      user,
    }) => {
      await enableFlakyDetection(user.id);

      await diffCapture(mainBuild, captureConfiguration, "story-pr-flip", (path) =>
        uploadPng(path, 0),
      );
      await diffCapture(mainBuild, captureConfiguration, "story-pr-flip", (path) =>
        uploadPng(path, 255),
      );
      const featureSnapshot = await diffCapture(
        featureBuild,
        captureConfiguration,
        "story-pr-flip",
        (path) => uploadPng(path, 0),
      );

      expect(await dbClient.diffs.findBySnapshot(featureSnapshot.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });

    test("does not record variants for feature-branch captures", async ({
      featureBuild,
      captureConfiguration,
      user,
    }) => {
      await enableFlakyDetection(user.id);

      const snapshot = await diffCapture(featureBuild, captureConfiguration, "story-pr", (path) =>
        uploadPng(path, 0),
      );

      expect(snapshot.variantId).toBeNull();
    });

    test("does not record variants when flaky detection is disabled", async ({
      mainBuild,
      captureConfiguration,
    }) => {
      const snapshot = await diffCapture(mainBuild, captureConfiguration, "story-off", (path) =>
        uploadPng(path, 0),
      );

      expect(snapshot.variantId).toBeNull();
    });
  });
});
