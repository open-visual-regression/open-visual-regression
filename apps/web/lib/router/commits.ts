"use server";

import { ORPCError } from "@orpc/client";

import { finalizeCommit } from "@ovr/builds/commits";
import { dbClient } from "@ovr/db/client";

import { type Uploader, uploaderMiddleware } from "./middleware";
import { os } from "./os";

// An API key can only finalize a commit its project has a build on.
const resolveOrganizationId = async (uploader: Uploader, commitSha: string): Promise<string> => {
  if (uploader.kind === "uploadToken") {
    return uploader.organizationId;
  }

  const project = await dbClient.projects.findById(uploader.projectId);
  const [build] = await dbClient.builds.findMany(
    { projectIds: [uploader.projectId], commitShas: [commitSha] },
    { limit: 1 },
  );

  if (!project || !build) {
    throw new ORPCError("NOT_FOUND", {
      message: "this API key's project has no build for this commit",
    });
  }

  return project.organizationId;
};

export const finalize = os.commits.finalize
  .use(uploaderMiddleware)
  .handler(async ({ input, context }) => {
    const organizationId = await resolveOrganizationId(context.uploader, input.commitSha);

    const result = await finalizeCommit({ organizationId, commitSha: input.commitSha });

    if (result.status === "error") {
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "the build queue is unavailable, so the commit status wasn't published",
      });
    }

    return result.data;
  })
  .actionable();
