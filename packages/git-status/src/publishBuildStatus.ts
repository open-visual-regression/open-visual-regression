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
import { renderSummary, renderTitle, type SnapshotTotals, toSnapshotTotals } from "./summary";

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
  findProjectName: (projectId: string) => Promise<string | undefined>;
  findSnapshotTotals: (buildId: string) => Promise<SnapshotTotals>;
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
  findProjectName: async (projectId) => (await dbClient.projects.findById(projectId))?.name,
  findSnapshotTotals: async (buildId) =>
    toSnapshotTotals(await dbClient.snapshots.getDisplayStatusCounts(buildId)),
  recordPublication: dbClient.gitStatusPublications.record,
  resolveAdapter,
  resolveToken,
  send,
  baseUrl: process.env.BASE_URL ?? "http://localhost:3000",
});

// Opens the build on the snapshots the check is waiting on, when there are some.
const withStatusFilter = (
  buildUrl: string,
  { processingStatus, reviewStatus }: Pick<BuildForPublish, "processingStatus" | "reviewStatus">,
): string => {
  if (processingStatus !== "success") {
    return buildUrl;
  }
  switch (reviewStatus) {
    case "needs_review":
    case "rejected":
      return `${buildUrl}?status=${reviewStatus}`;
    default:
      return buildUrl;
  }
};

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
  const isCapturing =
    build.processingStatus === "queued" || build.processingStatus === "processing";
  const [projectName, totals] = await Promise.all([
    deps.findProjectName(build.projectId),
    isCapturing ? null : deps.findSnapshotTotals(build.id),
  ]);
  const rows = [
    {
      projectName: projectName ?? "Unknown project",
      status,
      totals,
      url: withStatusFilter(buildUrl, build),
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
        details: {
          title: renderTitle(status, totals),
          summary: renderSummary({ url: buildUrl, rows }),
        },
      },
      buildId: build.id,
      logContext: { buildId: build.id },
    },
    deps,
  );
};
