import { dbClient } from "@ovr/db/client";
import type {
  BuildComparisonFallbackReason,
  BuildProcessingStatus,
  BuildReviewStatus,
  GitAuthType,
  GitProvider,
} from "@ovr/db/schema";

import { resolveAdapter } from "./adapters";
import { resolveToken } from "./auth";
import { isCapturing, type SnapshotTotals, toSnapshotTotals } from "./checkSummary";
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
  fallbackReason?: BuildComparisonFallbackReason | null;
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
  findProjectName: (projectId: string) => Promise<string | undefined>;
  findSnapshotTotals: (buildId: string) => Promise<SnapshotTotals>;
  baseUrl: string;
};

const defaultDeps = (): PublishBuildStatusDeps => ({
  findBuild: async (buildId) => {
    const [build, comparison] = await Promise.all([
      dbClient.builds.findById(buildId),
      dbClient.buildComparisons.findByBuild(buildId),
    ]);
    return build && { ...build, fallbackReason: comparison?.fallbackReason };
  },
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
  findProjectName: async (projectId) => (await dbClient.projects.findById(projectId))?.name,
  findSnapshotTotals: async (buildId) =>
    toSnapshotTotals(await dbClient.snapshots.getDisplayStatusCounts(buildId)),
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

  const status = mapBuildStatus(build);
  const { state, description } = status;
  const buildUrl = `${deps.baseUrl}/projects/${build.projectId}/builds/${build.id}`;
  const capturing = isCapturing(build);
  const [projectName, totals] = await Promise.all([
    deps.findProjectName(build.projectId),
    capturing ? null : deps.findSnapshotTotals(build.id),
  ]);
  const builds = [
    {
      projectName: projectName ?? "Unknown project",
      status,
      totals,
      url: buildUrl,
    },
  ];

  await sendStatus(
    {
      integration,
      request: {
        sha: build.commitSha,
        state,
        context: integration.checkContext,
        description,
        targetUrl: buildUrl,
        summary: { url: buildUrl, totals, builds },
      },
      buildId: build.id,
      logContext: { buildId: build.id },
    },
    deps,
  );
};
