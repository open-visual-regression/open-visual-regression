import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import ky from "ky";
import * as tar from "tar";

import { TARGET_FILES_DIR } from "@ovr/api/contracts/builds";

import type { TargetFile } from "./targetFiles";

type CreateArtifactTarballOptions = {
  exclude?: string[];
  targetFiles?: TargetFile[];
};

export const createArtifactTarball = async (
  dir: string,
  { exclude = [], targetFiles = [] }: CreateArtifactTarballOptions = {},
): Promise<Buffer> => {
  const tmpDir = await mkdtemp(path.join(tmpdir(), "ovr-"));
  const tarballPath = path.join(tmpDir, "artifact.tar.gz");
  const archivePaths = new Map(
    targetFiles.map(({ absolutePath, file }) => [
      absolutePath,
      path.posix.join(TARGET_FILES_DIR, file),
    ]),
  );

  try {
    await tar.create(
      {
        gzip: true,
        file: tarballPath,
        cwd: dir,
        filter: (file) => !exclude.includes(path.posix.normalize(file)),
        onWriteEntry: (entry) => {
          entry.path = archivePaths.get(entry.absolute ?? "") ?? entry.path;
        },
      },
      [".", ...archivePaths.keys()],
    );
    return await readFile(tarballPath);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
};

export const uploadArtifact = async (uploadUrl: string, artifact: Buffer): Promise<void> => {
  await ky.put(uploadUrl, {
    body: new Uint8Array(artifact),
    headers: { "Content-Type": "application/gzip" },
    retry: { limit: 3 },
  });
};
