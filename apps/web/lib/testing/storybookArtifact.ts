import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import * as tar from "tar";

import { storage } from "@ovr/storage";

export const uploadStorybookArtifact = async (
  artifactPath: string,
  files: Record<string, string>,
) => {
  const dir = await mkdtemp(path.join(tmpdir(), "ovr-artifact-"));
  try {
    for (const [relativePath, contents] of Object.entries(files)) {
      const fullPath = path.join(dir, relativePath);
      await mkdir(path.dirname(fullPath), { recursive: true });
      await writeFile(fullPath, contents);
    }
    const tarballPath = path.join(dir, "artifact.tar.gz");
    await tar.c({ gzip: true, file: tarballPath, cwd: dir }, Object.keys(files));
    await storage.uploadFile(artifactPath, await readFile(tarballPath), "application/gzip");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
