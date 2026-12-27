import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { PNG } from "pngjs";
import * as tar from "tar";

import { dbClient } from "@ovr/db/client";
import type { ExtractJobTarget } from "@ovr/queue";
import { storage } from "@ovr/storage";

import { extractReplays } from "../replays";
import { diffSnapshot } from "../snapshots";
import { describe, expect, test } from "./fixtures";

const REPLAY: ExtractJobTarget = {
  id: "replay-a",
  title: "checkout",
  name: "pays by card",
  browser: "chromium",
  startedAt: "2026-12-26T10:00:00.000Z",
  completedAt: "2026-12-26T10:00:04.200Z",
  videoFile: "0.webm",
  imageFile: "0.png",
  traceFile: "0.zip",
};

const WEBM = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01]);
const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x01]);

const uploadReplayArtifact = async (artifactPath: string, video: Buffer = WEBM): Promise<void> => {
  const workDir = await mkdtemp(path.join(tmpdir(), "ovr-replay-fixture-"));

  try {
    await writeFile(path.join(workDir, "0.webm"), video);
    await writeFile(path.join(workDir, "0.png"), PNG.sync.write(new PNG({ width: 4, height: 2 })));
    await writeFile(path.join(workDir, "0.zip"), ZIP);
    const tarballPath = path.join(workDir, "artifact.tar.gz");
    await tar.create({ gzip: true, file: tarballPath, cwd: workDir }, ["0.webm", "0.png", "0.zip"]);
    await storage.uploadFile(artifactPath, await readFile(tarballPath), "application/gzip");
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
};

type BuildRow = Pick<
  NonNullable<Awaited<ReturnType<typeof dbClient.builds.findById>>>,
  "id" | "artifactPath"
>;

const processReplayBuild = async (build: BuildRow) => {
  await uploadReplayArtifact(build.artifactPath);
  await extractReplays(build.id, [REPLAY]);

  const [snapshot] = await dbClient.snapshots.findByBuild(build.id);
  const diff = await dbClient.diffs.findBySnapshot(snapshot!.id);
  await diffSnapshot(snapshot!.id, diff!.id);
  await dbClient.builds.updateProcessingStatus(build.id, "success");

  return { snapshot: snapshot!, diff: await dbClient.diffs.findById(diff!.id) };
};

describe("extractReplays", () => {
  test("should store each replay's video, end picture and trace", async ({ featureBuild }) => {
    await uploadReplayArtifact(featureBuild.artifactPath);

    await extractReplays(featureBuild.id, [REPLAY]);

    const [snapshot] = await dbClient.snapshots.findByBuild(featureBuild.id);
    expect(snapshot).toMatchObject({
      mediaType: "video",
      targetId: "replay-a",
      targetTitle: "checkout",
      targetName: "pays by card",
      browser: "chromium",
      status: "success",
      imageWidth: 4,
      imageHeight: 2,
    });
    expect(Date.parse(snapshot!.completedAt!) - Date.parse(snapshot!.startedAt!)).toBe(4200);
    expect(await storage.objectExists(snapshot!.videoPath!)).toBe(true);
    expect(await storage.objectExists(snapshot!.imagePath!)).toBe(true);
    expect(await storage.objectExists(snapshot!.tracePath!)).toBe(true);
  });

  test("should error a replay whose file isn't a video", async ({ featureBuild }) => {
    await uploadReplayArtifact(featureBuild.artifactPath, Buffer.from("<html></html>"));

    await extractReplays(featureBuild.id, [REPLAY]);

    expect(await dbClient.snapshots.findByBuild(featureBuild.id)).toMatchObject([
      {
        mediaType: "video",
        status: "error",
        errorMessage: "The video of this test isn't a WebM video",
      },
    ]);
  });

  test("should keep a failed test's video, and fail it with the reason", async ({
    featureBuild,
  }) => {
    await uploadReplayArtifact(featureBuild.artifactPath);

    await extractReplays(featureBuild.id, [{ ...REPLAY, errorMessage: "Expected: visible" }]);

    const [snapshot] = await dbClient.snapshots.findByBuild(featureBuild.id);
    expect(snapshot).toMatchObject({ status: "error", errorMessage: "Expected: visible" });
    expect(await storage.objectExists(snapshot!.videoPath!)).toBe(true);
  });

  test("should fail a test that has no video with the reason", async ({ featureBuild }) => {
    await uploadReplayArtifact(featureBuild.artifactPath);
    const { videoFile: _video, imageFile: _image, traceFile: _trace, ...replay } = REPLAY;

    await extractReplays(featureBuild.id, [{ ...replay, errorMessage: "Expected: 200" }]);

    expect(await dbClient.snapshots.findByBuild(featureBuild.id)).toMatchObject([
      { mediaType: "video", status: "error", errorMessage: "Expected: 200", videoPath: null },
    ]);
  });

  test("should ask for a review of a test that isn't on the main branch yet", async ({
    featureBuild,
  }) => {
    const { diff } = await processReplayBuild(featureBuild);

    expect(diff).toMatchObject({ processingStatus: "success", reviewStatus: "needs_review" });
  });

  test("should pass a test that is already on the main branch", async ({
    mainBuild,
    featureBuild,
  }) => {
    const main = await processReplayBuild(mainBuild);
    const feature = await processReplayBuild(featureBuild);

    expect(main.diff).toMatchObject({ reviewStatus: "auto_approved" });
    expect(feature.diff).toMatchObject({ reviewStatus: "unchanged", pixelDiffCount: null });
  });
});
