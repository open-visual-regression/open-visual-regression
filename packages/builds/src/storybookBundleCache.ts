import { createWriteStream } from "node:fs";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";

import * as tar from "tar";

import { createLogger } from "@ovr/logger";
import { storage } from "@ovr/storage";

const logger = createLogger("storybook-cache");

const cacheRoot = (): string => path.join(tmpdir(), "ovr-storybook-cache");

const bundleDirFor = (buildId: string): string => path.join(cacheRoot(), buildId);

const sizeFileFor = (bundleDir: string): string => `${bundleDir}.size`;

const maxCacheBytes = (): number => {
  const parsed = Number(process.env.OVR_STORYBOOK_CACHE_BYTES);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 2 * 1024 ** 3;
};

const inflight = new Map<string, Promise<string>>();

const leased = new Map<string, number>();

const lease = (bundleDir: string): void => {
  leased.set(bundleDir, (leased.get(bundleDir) ?? 0) + 1);
};

const release = (bundleDir: string): void => {
  const remaining = (leased.get(bundleDir) ?? 0) - 1;
  if (remaining > 0) {
    leased.set(bundleDir, remaining);
  } else {
    leased.delete(bundleDir);
  }
};

const statOrNull = (target: string) => stat(target).catch(() => null);

const directorySize = async (dir: string): Promise<number> => {
  const entries = await readdir(dir, { withFileTypes: true });
  const sizes = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return directorySize(fullPath);
      }
      return (await statOrNull(fullPath))?.size ?? 0;
    }),
  );
  return sizes.reduce((total, size) => total + size, 0);
};

const recordSize = async (bundleDir: string, contentsDir: string): Promise<number> => {
  const size = await directorySize(contentsDir);
  await writeFile(sizeFileFor(bundleDir), String(size));
  return size;
};

const bundleSize = async (bundleDir: string): Promise<number> => {
  const recorded = Number(await readFile(sizeFileFor(bundleDir), "utf-8").catch(() => null));
  return recorded > 0 ? recorded : recordSize(bundleDir, bundleDir);
};

const removeBundle = async (bundleDir: string): Promise<void> => {
  await rm(bundleDir, { recursive: true, force: true });
  await rm(sizeFileFor(bundleDir), { force: true });
};

type CachedBundle = { fullPath: string; mtimeMs: number; size: number };

const evictIfOverCap = async (keep: string): Promise<void> => {
  const root = cacheRoot();
  const maxBytes = maxCacheBytes();

  try {
    const names = await readdir(root);
    const present: CachedBundle[] = [];

    for (const name of names) {
      const fullPath = path.join(root, name);
      const stats = await statOrNull(fullPath);
      if (stats?.isDirectory()) {
        present.push({ fullPath, mtimeMs: stats.mtimeMs, size: await bundleSize(fullPath) });
      }
    }

    let total = present.reduce((sum, dir) => sum + dir.size, 0);

    for (const dir of present.sort((a, b) => a.mtimeMs - b.mtimeMs)) {
      if (total <= maxBytes) {
        break;
      }
      if (dir.fullPath === keep || leased.has(dir.fullPath)) {
        continue;
      }
      await removeBundle(dir.fullPath).catch((err: unknown) => {
        logger.warn({ err, dir: dir.fullPath }, "failed to evict cached storybook bundle");
      });
      total -= dir.size;
    }
  } catch (err) {
    logger.warn({ err }, "storybook bundle cache eviction failed");
  }
};

const materialize = async (
  buildId: string,
  artifactPath: string,
  bundleDir: string,
): Promise<string> => {
  const workDir = await mkdtemp(path.join(tmpdir(), `ovr-bundle-${buildId}-`));
  const tarballPath = path.join(workDir, "artifact.tar.gz");
  const stagingDir = path.join(workDir, "bundle");
  const startedAt = performance.now();

  try {
    const artifactStream = await storage.getFileStream(artifactPath);
    await pipeline(artifactStream, createWriteStream(tarballPath));
    await mkdir(stagingDir, { recursive: true });
    await tar.x({ file: tarballPath, cwd: stagingDir });
    await recordSize(bundleDir, stagingDir);

    try {
      await rename(stagingDir, bundleDir);
    } catch {
      const stats = await statOrNull(bundleDir);
      if (!stats?.isDirectory()) {
        throw new Error(`Failed to publish bundle for build ${buildId}`);
      }
    }

    logger.info(
      { buildId, downloadMs: Math.round(performance.now() - startedAt) },
      "storybook bundle downloaded and extracted",
    );

    await evictIfOverCap(bundleDir);
    return bundleDir;
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch((err: unknown) => {
      logger.warn({ err, workDir }, "failed to remove storybook extraction temp dir");
    });
  }
};

export const getBundleDir = async (buildId: string, artifactPath: string): Promise<string> => {
  await mkdir(cacheRoot(), { recursive: true });

  const bundleDir = bundleDirFor(buildId);

  const cached = await statOrNull(bundleDir);
  if (cached?.isDirectory()) {
    await utimes(bundleDir, new Date(), new Date()).catch((err: unknown) => {
      logger.debug({ err, bundleDir }, "failed to bump storybook bundle mtime");
    });
    return bundleDir;
  }

  const existing = inflight.get(buildId);
  if (existing) {
    return existing;
  }

  const job = materialize(buildId, artifactPath, bundleDir).finally(() => inflight.delete(buildId));
  inflight.set(buildId, job);
  return job;
};

export const withBundleDir = async <T>(
  buildId: string,
  artifactPath: string,
  fn: (bundleDir: string) => Promise<T>,
): Promise<T> => {
  const bundleDir = bundleDirFor(buildId);

  lease(bundleDir);
  try {
    return await fn(await getBundleDir(buildId, artifactPath));
  } finally {
    release(bundleDir);
  }
};
