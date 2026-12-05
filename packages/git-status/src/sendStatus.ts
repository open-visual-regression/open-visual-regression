import type { GitProvider } from "@ovr/db/schema";
import { createLogger } from "@ovr/logger";
import { createCounter } from "@ovr/metrics";

import type { IntegrationAuth, ResolvedToken } from "./auth";
import type { Adapter, PublishOutcome, PublishRequest, send } from "./publisher";

const logger = createLogger("git-status");

const publications = createCounter<{
  provider: GitProvider;
  state: PublishRequest["state"];
  outcome: PublishOutcome["outcome"];
}>("ovr.git.status.publications", {
  description: "Commit statuses sent to the git provider, by the state sent and the outcome.",
});

type PublicationRecord = {
  // Empty for a commit's combined status, which no single build owns.
  buildId: string | null;
  commitSha: string;
  context: string;
  state: PublishRequest["state"];
  outcome: PublishOutcome["outcome"];
  httpStatus: number | null;
  error: string | null;
};

export type SendStatusDeps = {
  recordPublication: (values: PublicationRecord) => Promise<unknown>;
  resolveAdapter: (provider: GitProvider) => Adapter;
  resolveToken: (integration: IntegrationAuth) => Promise<ResolvedToken>;
  send: (request: Parameters<typeof send>[0]) => Promise<PublishOutcome>;
};

export class GitStatusPublishError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GitStatusPublishError";
  }
}

type SendStatusInput = {
  integration: IntegrationAuth;
  request: PublishRequest;
  buildId: string | null;
  // Identifies what the status is for in the logs, such as the build or the commit.
  logContext: Record<string, unknown>;
};

// Posts one commit status and records the outcome. Throws when a retry could succeed, so the job
// that called it retries.
export const sendStatus = async (
  { integration, request, buildId, logContext }: SendStatusInput,
  deps: SendStatusDeps,
): Promise<void> => {
  const { provider } = integration;
  const { state } = request;
  const adapter = deps.resolveAdapter(provider);

  const resolved = await deps.resolveToken(integration);
  if (!resolved.ok) {
    await deps.recordPublication({
      buildId,
      commitSha: request.sha,
      context: request.context,
      state,
      outcome: "error",
      httpStatus: null,
      error: resolved.error,
    });
    publications.add(1, { provider, state, outcome: "error" });
    logger.error(
      {
        ...logContext,
        provider,
        authType: integration.authType,
        retryable: resolved.retryable,
        error: resolved.error,
      },
      "could not get a token to publish the commit status",
    );

    if (resolved.retryable) {
      throw new GitStatusPublishError(resolved.error);
    }

    return;
  }

  const sendWithToken = (token: string) =>
    deps.send(
      adapter.buildRequest(
        { provider, repoIdentifier: integration.repoIdentifier, token },
        request,
      ),
    );

  let result: PublishOutcome = await sendWithToken(resolved.token);

  // A cached token can be revoked before it expires.
  if (result.outcome === "error" && result.httpStatus === 401 && resolved.invalidate) {
    resolved.invalidate();
    const refreshed = await deps.resolveToken(integration);
    result = refreshed.ok
      ? await sendWithToken(refreshed.token)
      : { outcome: "error", error: refreshed.error, retryable: refreshed.retryable };
  }

  await deps.recordPublication({
    buildId,
    commitSha: request.sha,
    context: request.context,
    state,
    outcome: result.outcome,
    httpStatus: result.httpStatus ?? null,
    error: result.error ?? null,
  });
  publications.add(1, { provider, state, outcome: result.outcome });

  if (result.outcome === "error") {
    logger.error(
      {
        ...logContext,
        provider,
        state,
        httpStatus: result.httpStatus,
        retryable: result.retryable,
      },
      "failed to publish commit status",
    );

    if (result.retryable) {
      throw new GitStatusPublishError(result.error ?? "failed to publish commit status");
    }

    return;
  }

  logger.info(
    { ...logContext, provider, state, httpStatus: result.httpStatus },
    "published commit status",
  );
};
