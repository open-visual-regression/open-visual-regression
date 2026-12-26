import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

import { ORPCError } from "@orpc/client";

import { TARGET_FILES_DIR } from "@ovr/api/contracts/builds";
import { getBundleDir } from "@ovr/builds/storybookBundleCache";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import { getContentType } from "@ovr/storage/content-type";

type StorybookBuild = Pick<NonNullable<BuildDbSchema>, "id" | "buildType" | "artifactPath">;

const resolveBundleFile = async (
  build: StorybookBuild,
  relativePath: string,
): Promise<string | null> => {
  const bundleDir = await getBundleDir(build.id, build.artifactPath);
  const filePath = path.join(bundleDir, relativePath);

  if (filePath !== bundleDir && !filePath.startsWith(bundleDir + path.sep)) {
    throw new ORPCError("FORBIDDEN");
  }

  const stats = await stat(filePath).catch(() => null);

  return stats?.isFile() ? filePath : null;
};

export const readStorybookFile = async (build: StorybookBuild, requestedPath: string) => {
  if (build.buildType !== "storybook") {
    throw new ORPCError("NOT_FOUND");
  }

  const relativePath = path.posix.normalize(requestedPath);

  if (path.posix.isAbsolute(relativePath) || relativePath.split("/").includes("..")) {
    throw new ORPCError("FORBIDDEN");
  }

  if (relativePath.startsWith(`${TARGET_FILES_DIR}/`)) {
    throw new ORPCError("NOT_FOUND");
  }

  const filePath = await resolveBundleFile(build, relativePath);

  if (!filePath) {
    throw new ORPCError("NOT_FOUND");
  }

  return {
    contentType: getContentType(relativePath),
    body: Readable.toWeb(createReadStream(filePath)) as ReadableStream,
  };
};

export const readTargetFile = async (
  build: StorybookBuild,
  targetFile: string,
): Promise<string | null> => {
  const filePath = await resolveBundleFile(build, path.posix.join(TARGET_FILES_DIR, targetFile));

  return filePath ? readFile(filePath, "utf-8") : null;
};
