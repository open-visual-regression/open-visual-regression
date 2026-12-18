import { dbClient } from "@ovr/db/client";
import type {
  BuildProcessingStatus,
  BuildReviewStatus,
  GitAuthType,
  GitProvider,
} from "@ovr/db/schema";

import { resolveAdapter } from "./adapters";
import { resolveToken } from "./auth";
import { mapBuildStatus, send } from "./publisher";
import { sendStatus, type SendStatusDeps } from "./sendStatus";

export { GitStatusPublishError } from "./sendStatus";

type BuildForPublish = {
  id: string;
  projectId: string;
  commitSha: string;
  createdAt: string;
  processingStatus: BuildProcessingStatus;
  reviewStatus: BuildReviewStatus;
};

type IntegrationForPublish = {
  provider: GitProvider;
  repoIdentifier: string;
  authType: GitAuthType;
  checkContext: string;
  statusChecksEnabled: boolean;
};

export type PublishBuildStatusDeps = SendStatusDeps & {
  findBuild: (buildId: string) => Promise<BuildForPublish | undefined>;
  findIntegration: (projectId: string) => Promise<IntegrationForPublish | undefined>;
  hasNewerBuildForCommit: (build: BuildForPublish) => Promise<boolean>;
  baseUrl: string;
};

const defaultDeps = (): PublishBuildStatusDeps => ({
  findBuild: dbClient.builds.findById,
  findIntegration: dbClient.gitIntegrations.findByProject,
  hasNewerBuildForCommit: async (build) => {
    const [newer] = await dbClient.builds.findMany(
      {
        projectIds: [build.projectId],
        commitShas: [build.commitSha],
        createdAfter: { createdAt: build.createdAt, id: build.id },
      },
      { limit: 1 },
    );
    return newer !== undefined;
  },
  recordPublication: dbClient.gitStatusPublications.record,
  resolveAdapter,
  resolveToken,
  send,
  baseUrl: process.env.BASE_URL ?? "http://localhost:3000",
});

export const publishBuildStatus = async (
  buildId: string,
  deps: PublishBuildStatusDeps = defaultDeps(),
): Promise<void> => {
  const build = await deps.findBuild(buildId);
  if (!build) {
    return;
  }

  const integration = await deps.findIntegration(build.projectId);
  if (!integration?.statusChecksEnabled) {
    return;
  }

  // The check shows the latest run, so a superseded build's late update would hide the newer build's.
  if (await deps.hasNewerBuildForCommit(build)) {
    return;
  }

  const { state, description } = mapBuildStatus(build);

  await sendStatus(
    {
      integration,
      request: {
        sha: build.commitSha,
        state,
        context: integration.checkContext,
        description,
        targetUrl: `${deps.baseUrl}/projects/${build.projectId}/builds/${build.id}`,
      },
      buildId: build.id,
      logContext: { buildId: build.id },
    },
    deps,
  );
};
