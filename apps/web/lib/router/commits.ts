"use server";

import { ORPCError } from "@orpc/client";

import { finalizeCommit } from "@ovr/builds/commits";

import { apiKeyMiddleware } from "./middleware";
import { os } from "./os";

export const finalize = os.commits.finalize
  .use(apiKeyMiddleware)
  .handler(async ({ input, context }) => {
    const result = await finalizeCommit({
      organizationId: context.organizationId,
      commitSha: input.commitSha,
    });

    if (result.status === "error") {
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "the build queue is unavailable, so the commit status wasn't published",
      });
    }

    return result.data;
  })
  .actionable();
