const cancelInvitations = async () => {
  const { createLogger } = await import("@ovr/logger");
  const { dbClient } = await import("@ovr/db/client");
  const logger = createLogger("auth");

  try {
    const canceled = await dbClient.users.cancelAllInvitations();

    if (canceled.length > 0) {
      logger.info({ count: canceled.length }, "canceled pending invitations: SSO is on");
    }
  } catch (error) {
    logger.error({ err: error }, "could not cancel pending invitations");
  }
};

export const register = async () => {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { assertGitHubAppConfig } = await import("@ovr/git-status/githubApp/config");
  assertGitHubAppConfig();

  const { assertAuthConfig, usesTrustedProxy } = await import("@/lib/auth/config");
  assertAuthConfig();

  if (usesTrustedProxy()) {
    await cancelInvitations();
  }

  const { startMetrics } = await import("@ovr/metrics/server");
  const { APP_VERSION } = await import("@/lib/utils/version");
  if (await startMetrics({ serviceName: "ovr-web", serviceVersion: APP_VERSION })) {
    const { observeBuildsInProgress, observeQueues, observeStorageOutbox } =
      await import("@/lib/metrics");
    observeQueues();
    observeBuildsInProgress();
    observeStorageOutbox();

    const { observeDatabasePool } = await import("@ovr/db/metrics");
    observeDatabasePool("web");
  }
};

export const onRequestError = async (
  error: unknown,
  request: Readonly<{ path: string; method: string; headers: NodeJS.Dict<string | string[]> }>,
  context: Readonly<{ routerKind: string; routePath: string; routeType: string }>,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { createLogger } = await import("@ovr/logger");
  const logger = createLogger("request");

  logger.error(
    {
      err: error,
      path: request.path,
      method: request.method,
      routeType: context.routeType,
      routePath: context.routePath,
    },
    "unhandled request error",
  );

  const { requestErrors } = await import("@/lib/metrics");
  requestErrors.add(1, { route_type: context.routeType });
};
