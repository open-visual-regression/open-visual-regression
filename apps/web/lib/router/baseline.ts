"use server";

import { ORPCError } from "@orpc/client";

import { findBaselineBuild } from "@ovr/builds/builds";
import { dbClient } from "@ovr/db/client";

import { authenticatedMiddleware } from "./middleware";
import { os } from "./os";
import { readStorybookFile } from "./utils/storybookFile";

const getBaselineBuildId = async (projectId: string, organizationId: string) => {
  const project = await dbClient.projects.getProject({ projectId, organizationId });

  if (!project) {
    throw new ORPCError("NOT_FOUND", { message: "Project not found" });
  }

  const build = await findBaselineBuild(project);

  if (!build) {
    throw new ORPCError("NOT_FOUND", { message: "Baseline build not found" });
  }

  return build.id;
};

const redirectTo = (location: string) => ({
  status: 302 as const,
  headers: { location, "cache-control": "no-store" },
});

export const getBuild = os.baseline.getBuild
  .use(authenticatedMiddleware)
  .handler(async ({ input, context }) => {
    const buildId = await getBaselineBuildId(input.projectId, context.organizationId);

    return redirectTo(`/projects/${input.projectId}/builds/${buildId}`);
  })
  .actionable();

export const getStorybookFile = os.baseline.getStorybookFile
  .use(authenticatedMiddleware)
  .handler(async ({ input, context }) => {
    const buildId = await getBaselineBuildId(input.projectId, context.organizationId);
    const build = await dbClient.builds.findById(buildId);

    if (!build) {
      throw new ORPCError("NOT_FOUND", { message: "Baseline build not found" });
    }

    const { contentType, body } = await readStorybookFile(build, input.path);

    return {
      status: 200 as const,
      headers: {
        "content-type": contentType,
        // The file behind this URL changes whenever the baseline moves, so browsers revalidate
        // it on every load. The build ID in the ETag lets them reuse their copy until then.
        "cache-control": "private, no-cache",
        etag: `"${buildId}"`,
      },
      body,
    };
  })
  .actionable();
