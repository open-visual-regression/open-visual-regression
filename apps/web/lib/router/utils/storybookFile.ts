import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

import { ORPCError } from "@orpc/client";

import { getBundleDir } from "@ovr/builds/storybookBundleCache";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import { getContentType } from "@ovr/storage/content-type";

type StorybookBuild = Pick<NonNullable<BuildDbSchema>, "id" | "buildType" | "artifactPath">;

export const readStorybookFile = async (build: StorybookBuild, requestedPath: string) => {
  if (build.buildType !== "storybook") {
    throw new ORPCError("NOT_FOUND");
  }

  const relativePath = path.posix.normalize(requestedPath);

  if (path.posix.isAbsolute(relativePath) || relativePath.split("/").includes("..")) {
    throw new ORPCError("FORBIDDEN");
  }

  const bundleDir = await getBundleDir(build.id, build.artifactPath);
  const filePath = path.join(bundleDir, relativePath);

  if (filePath !== bundleDir && !filePath.startsWith(bundleDir + path.sep)) {
    throw new ORPCError("FORBIDDEN");
  }

  const stats = await stat(filePath).catch(() => null);

  if (!stats?.isFile()) {
    throw new ORPCError("NOT_FOUND");
  }

  return {
    contentType: getContentType(relativePath),
    body: Readable.toWeb(createReadStream(filePath)) as ReadableStream,
  };
};
