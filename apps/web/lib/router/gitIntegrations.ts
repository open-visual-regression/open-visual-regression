"use server";

import { ORPCError } from "@orpc/client";

import type { GitIntegrationSchema } from "@ovr/api/contracts/gitIntegrations";
import { dbClient } from "@ovr/db/client";
import type { GitIntegrationDbSchema } from "@ovr/db/repository/gitIntegrations";
import { availableAuthTypes, verifyIntegration } from "@ovr/git-status/auth";
import { formatCheckContext } from "@ovr/git-status/checkContext";

import { adminMiddleware, authenticatedMiddleware, projectMiddleware } from "./middleware";
import { os } from "./os";

const toGitIntegration = (integration: GitIntegrationDbSchema): GitIntegrationSchema => ({
  provider: integration.provider,
  repoIdentifier: integration.repoIdentifier,
  checkContext: integration.checkContext,
  statusChecksEnabled: integration.statusChecksEnabled,
  // Integrations were moved off token auth; one saved by the previous release mid-upgrade reads the same way.
  authType: integration.authType === "token" ? "github_app" : integration.authType,
});

export const get = os.gitIntegrations.get
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .use(projectMiddleware)
  .handler(async ({ input }) => {
    const integration = await dbClient.gitIntegrations.findByProject(input.projectId);

    return {
      integration: integration ? toGitIntegration(integration) : null,
      availableAuthTypes: availableAuthTypes(),
    };
  })
  .actionable();

export const upsert = os.gitIntegrations.upsert
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .use(projectMiddleware)
  .handler(async ({ input, context }) => {
    if (!availableAuthTypes()[input.provider].includes(input.authType)) {
      throw new ORPCError("BAD_REQUEST", {
        message: `${input.authType} authentication is not available for ${input.provider} on this deployment`,
      });
    }

    const integration = await dbClient.gitIntegrations.upsert({
      projectId: input.projectId,
      provider: input.provider,
      repoIdentifier: input.repoIdentifier,
      authType: input.authType,
      checkContext: formatCheckContext(context.project.name),
    });

    return toGitIntegration(integration!);
  })
  .actionable();

export const setStatusChecks = os.gitIntegrations.setStatusChecks
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .use(projectMiddleware)
  .handler(async ({ input }) => {
    const integration = await dbClient.gitIntegrations.setStatusChecksEnabled(
      input.projectId,
      input.enabled,
    );

    if (!integration) {
      throw new ORPCError("BAD_REQUEST", { message: "No git integration configured" });
    }

    return toGitIntegration(integration);
  })
  .actionable();

export const remove = os.gitIntegrations.remove
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .use(projectMiddleware)
  .handler(async ({ input }) => {
    await dbClient.gitIntegrations.remove(input.projectId);
  })
  .actionable();

export const testConnection = os.gitIntegrations.testConnection
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .use(projectMiddleware)
  .handler(async ({ input }) => {
    const integration = await dbClient.gitIntegrations.findByProject(input.projectId);

    if (!integration) {
      throw new ORPCError("BAD_REQUEST", { message: "No git integration configured" });
    }

    return verifyIntegration(integration);
  })
  .actionable();
