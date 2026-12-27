import { openAsBlob } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import ky from "ky";
import * as tar from "tar";

const UPLOAD_TIMEOUT_MS = 60 * 60 * 1000;

export const withArtifactTarball = async <T>(
  dir: string,
  exclude: string[],
  upload: (tarballPath: string) => Promise<T>,
): Promise<T> => {
  const tmpDir = await mkdtemp(path.join(tmpdir(), "ovr-"));
  const tarballPath = path.join(tmpDir, "artifact.tar.gz");

  try {
    await tar.create(
      {
        gzip: true,
        file: tarballPath,
        cwd: dir,
        filter: (file) => !exclude.includes(path.posix.normalize(file)),
      },
      ["."],
    );
    return await upload(tarballPath);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
};

export const uploadArtifact = async (uploadUrl: string, tarballPath: string): Promise<void> => {
  await ky.put(uploadUrl, {
    body: await openAsBlob(tarballPath),
    headers: { "Content-Type": "application/gzip" },
    retry: { limit: 3 },
    timeout: UPLOAD_TIMEOUT_MS,
  });
};
