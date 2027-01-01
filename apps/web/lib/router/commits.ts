"use server";

import { ORPCError } from "@orpc/client";

import { finalizeCommit } from "@ovr/builds/commits";
import { dbClient } from "@ovr/db/client";

import { apiKeyMiddleware, keyOrganizationMiddleware } from "./middleware";
import { os } from "./os";

export const finalize = os.commits.finalize
  .use(apiKeyMiddleware)
  .use(keyOrganizationMiddleware)
  .handler(async ({ input, context }) => {
    const { keyScope, organizationId } = context;

    if (keyScope.kind === "project") {
      const builds = await dbClient.builds.findLatestForCommit({
        organizationId,
        commitSha: input.commitSha,
      });

      if (!builds.some((build) => build.projectId === keyScope.projectId)) {
        throw new ORPCError("NOT_FOUND", {
          message: "this API key's project has no build for this commit",
        });
      }
    }

    const result = await finalizeCommit({ organizationId, commitSha: input.commitSha });

    if (result.status === "error") {
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "the build queue is unavailable, so the commit status wasn't published",
      });
    }

    return result.data;
  })
  .actionable();
