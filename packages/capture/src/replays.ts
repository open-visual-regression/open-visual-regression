import { createReadStream } from "node:fs";
import { lstat, open } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { publishStatus } from "@ovr/builds/builds";
import { mapWithConcurrency } from "@ovr/builds/lib/concurrency";
import { withBundleDir } from "@ovr/builds/storybookBundleCache";
import { dbClient } from "@ovr/db/client";
import type { SnapshotDbSchema } from "@ovr/db/repository/snapshots";
import type { ExtractJobTarget } from "@ovr/queue";
import { storage } from "@ovr/storage";

import { snapshotsCreated } from "./lib/metrics";
import { enqueueSnapshotDiff, markSnapshotErrored } from "./snapshots";

const UPLOAD_CONCURRENCY = 4;

const WEBM_SIGNATURE = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
const ZIP_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

class InvalidReplayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidReplayError";
  }
}

type ReplayImage = { file: string; width: number; height: number };

type Replay = {
  videoFile: string | null;
  image: ReplayImage | null;
  traceFile: string | null;
  errorMessage: string | null;
  startedAt?: string;
  completedAt?: string;
};

const isRegularFile = async (file: string): Promise<boolean> =>
  (await lstat(file).catch(() => null))?.isFile() ?? false;

const readFileStart = async (file: string, length: number): Promise<Buffer> => {
  const handle = await open(file);
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(length), 0, length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
};

const hasSignature = async (file: string, signature: Buffer): Promise<boolean> =>
  (await isRegularFile(file)) && (await readFileStart(file, signature.length)).equals(signature);

const readVideo = async (file: string): Promise<string> => {
  if (!(await hasSignature(file, WEBM_SIGNATURE))) {
    throw new InvalidReplayError("The video of this test isn't a WebM video");
  }

  return file;
};

const readTrace = async (file: string): Promise<string> => {
  if (!(await hasSignature(file, ZIP_SIGNATURE))) {
    throw new InvalidReplayError("The trace of this test isn't a ZIP file");
  }

  return file;
};

const readImage = async (file: string): Promise<ReplayImage> => {
  const metadata = (await isRegularFile(file))
    ? await sharp(file)
        .metadata()
        .catch(() => null)
    : null;

  if (metadata?.format !== "png") {
    throw new InvalidReplayError("The screenshot of the end of this test isn't a PNG image");
  }

  return { file, width: metadata.width, height: metadata.height };
};

const readReplay = async (
  bundleDir: string,
  target: ExtractJobTarget | undefined,
): Promise<Replay> => {
  if (!target?.videoFile && !target?.errorMessage) {
    throw new InvalidReplayError("This test has no video");
  }

  return {
    videoFile: target.videoFile ? await readVideo(path.join(bundleDir, target.videoFile)) : null,
    image: target.imageFile ? await readImage(path.join(bundleDir, target.imageFile)) : null,
    traceFile: target.traceFile ? await readTrace(path.join(bundleDir, target.traceFile)) : null,
    errorMessage: target.errorMessage ?? null,
    startedAt: target.startedAt,
    completedAt: target.completedAt,
  };
};

const storeReplay = async (
  projectId: string,
  snapshot: SnapshotDbSchema,
  { videoFile, image, traceFile, errorMessage, startedAt, completedAt }: Replay,
): Promise<void> => {
  const storedPath = `${projectId}/builds/${snapshot.buildId}/snapshots/${snapshot.id}`;
  const videoPath = videoFile ? `${storedPath}.webm` : null;
  const imagePath = image ? `${storedPath}.png` : null;
  const tracePath = traceFile ? `${storedPath}.zip` : null;

  if (videoFile && videoPath) {
    await storage.uploadFile(videoPath, createReadStream(videoFile), "video/webm");
  }
  if (image && imagePath) {
    await storage.uploadFile(imagePath, createReadStream(image.file), "image/png");
  }
  if (traceFile && tracePath) {
    await storage.uploadFile(tracePath, createReadStream(traceFile), "application/zip");
  }

  const stored = await dbClient.snapshots.updateCaptureResult(snapshot.id, {
    status: errorMessage ? "error" : "success",
    errorMessage,
    videoPath,
    imagePath,
    tracePath,
    imageWidth: image?.width ?? null,
    imageHeight: image?.height ?? null,
    startedAt,
    completedAt,
  });
  if (stored && errorMessage) {
    await dbClient.snapshotLogs.createMany({
      values: [{ snapshotId: snapshot.id, level: "error", message: errorMessage }],
    });
  }
  if (stored) {
    await enqueueSnapshotDiff(snapshot.id);
  }
};

const processReplay = async (
  bundleDir: string,
  projectId: string,
  snapshot: SnapshotDbSchema,
  target: ExtractJobTarget | undefined,
): Promise<void> => {
  if (snapshot.status === "canceled") {
    return;
  }

  if (snapshot.status !== "queued") {
    await enqueueSnapshotDiff(snapshot.id);
    return;
  }

  try {
    await storeReplay(projectId, snapshot, await readReplay(bundleDir, target));
  } catch (error) {
    if (!(error instanceof InvalidReplayError)) {
      throw error;
    }
    await markSnapshotErrored(snapshot.id, error);
  }
};

export const extractReplays = async (
  buildId: string,
  targets: ExtractJobTarget[],
): Promise<void> => {
  const build = await dbClient.builds.findById(buildId);

  if (!build) {
    throw new Error(`Build not found: ${buildId}`);
  }

  const created = await dbClient.snapshots.createForBuild({
    buildId,
    values: targets.map((target) => ({
      buildId,
      mediaType: "video" as const,
      browser: target.browser ?? "",
      viewportWidth: 0,
      viewportHeight: 0,
      viewportName: "",
      targetId: target.id,
      targetTitle: target.title,
      targetName: target.name,
      status: "queued" as const,
    })),
  });
  snapshotsCreated.add(created.length, { status: "queued" });

  if (await dbClient.builds.startProcessing(buildId)) {
    await publishStatus(buildId);
  }

  const current = await dbClient.builds.findById(buildId);
  if (current?.processingStatus === "canceled") {
    await dbClient.snapshots.markUnfinishedAs(buildId, "canceled");
    return;
  }

  const snapshots = await dbClient.snapshots.findByBuild(buildId);
  const targetsById = new Map(targets.map((target) => [target.id, target]));

  await withBundleDir(buildId, build.artifactPath, (bundleDir) =>
    mapWithConcurrency(snapshots, UPLOAD_CONCURRENCY, (snapshot) =>
      processReplay(bundleDir, build.projectId, snapshot, targetsById.get(snapshot.targetId)),
    ),
  );
};
