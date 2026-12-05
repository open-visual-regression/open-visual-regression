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
  processingStatus: BuildProcessingStatus;
  reviewStatus: BuildReviewStatus;
};

type IntegrationForPublish = {
  provider: GitProvider;
  repoIdentifier: string;
  authType: GitAuthType;
  encryptedToken: string | null;
  checkContext: string;
  statusChecksEnabled: boolean;
};

export type PublishBuildStatusDeps = SendStatusDeps & {
  findBuild: (buildId: string) => Promise<BuildForPublish | undefined>;
  findIntegration: (projectId: string) => Promise<IntegrationForPublish | undefined>;
  findProject: (projectId: string) => Promise<{ combinedStatusCheck: boolean } | undefined>;
  baseUrl: string;
};

const defaultDeps = (): PublishBuildStatusDeps => ({
  findBuild: dbClient.builds.findById,
  findIntegration: dbClient.gitIntegrations.findByProject,
  findProject: dbClient.projects.findById,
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

  const [integration, project] = await Promise.all([
    deps.findIntegration(build.projectId),
    deps.findProject(build.projectId),
  ]);
  // The project may have moved to the combined status check since this job was queued.
  if (!integration?.statusChecksEnabled || project?.combinedStatusCheck) {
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
