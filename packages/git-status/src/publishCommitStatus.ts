import { dbClient } from "@ovr/db/client";
import type {
  BuildProcessingStatus,
  BuildReviewStatus,
  GitAuthType,
  GitProvider,
} from "@ovr/db/schema";

import { resolveAdapter } from "./adapters";
import { resolveToken } from "./auth";
import { COMBINED_CHECK_CONTEXT } from "./checkContext";
import { mapBuildStatus, mapCommitStatus, send } from "./publisher";
import { sendStatus, type SendStatusDeps } from "./sendStatus";
import {
  type BuildSummaryRow,
  isCapturing,
  renderSummary,
  renderTitle,
  type SnapshotTotals,
  sumSnapshotTotals,
  toSnapshotTotals,
  withStatusFilter,
} from "./summary";

type CommitKey = {
  organizationId: string;
  commitSha: string;
};

type Integration = {
  provider: GitProvider;
  repoIdentifier: string;
  authType: GitAuthType;
  statusChecksEnabled: boolean;
};

type CommitBuild = {
  id: string;
  projectId: string;
  projectName: string;
  processingStatus: BuildProcessingStatus;
  reviewStatus: BuildReviewStatus;
  createdAt: string;
  combinedStatusCheck: boolean;
  integration: Integration | null;
};

type ConnectedBuild = CommitBuild & { integration: Integration };

export type PublishCommitStatusDeps = SendStatusDeps & {
  findBuilds: (commit: CommitKey) => Promise<CommitBuild[]>;
  isFinalized: (commit: CommitKey) => Promise<boolean>;
  findSnapshotTotals: (buildId: string) => Promise<SnapshotTotals>;
  baseUrl: string;
};

const defaultDeps = (): PublishCommitStatusDeps => ({
  findBuilds: dbClient.builds.findLatestForCommit,
  isFinalized: async (commit) => (await dbClient.commitFinalizations.find(commit)) !== undefined,
  findSnapshotTotals: async (buildId) =>
    toSnapshotTotals(await dbClient.snapshots.getDisplayStatusCounts(buildId)),
  recordPublication: dbClient.gitStatusPublications.record,
  resolveAdapter,
  resolveToken,
  send,
  baseUrl: process.env.BASE_URL ?? "http://localhost:3000",
});

const postsStatuses = (build: CommitBuild): build is ConnectedBuild =>
  build.integration?.statusChecksEnabled === true;

const groupByRepo = (builds: ConnectedBuild[]): ConnectedBuild[][] => {
  const groups = new Map<string, ConnectedBuild[]>();
  for (const build of builds) {
    const key = `${build.integration.provider}:${build.integration.repoIdentifier}`;
    groups.set(key, [...(groups.get(key) ?? []), build]);
  }
  return [...groups.values()];
};

const byProjectName = (a: CommitBuild, b: CommitBuild): number =>
  a.projectName.localeCompare(b.projectName, "en-US");

const describeBuilds = async (
  builds: CommitBuild[],
  deps: PublishCommitStatusDeps,
): Promise<BuildSummaryRow[]> =>
  Promise.all(
    [...builds].sort(byProjectName).map(async (build) => {
      const buildUrl = `${deps.baseUrl}/projects/${build.projectId}/builds/${build.id}`;
      return {
        projectName: build.projectName,
        status: mapBuildStatus(build),
        totals: isCapturing(build) ? null : await deps.findSnapshotTotals(build.id),
        url: withStatusFilter(buildUrl, build),
      };
    }),
  );

const latestOf = (builds: ConnectedBuild[]): ConnectedBuild =>
  builds.reduce((latest, build) => (build.createdAt > latest.createdAt ? build : latest));

export const publishCommitStatus = async (
  commit: CommitKey,
  deps: PublishCommitStatusDeps = defaultDeps(),
): Promise<void> => {
  const [commitBuilds, finalized] = await Promise.all([
    deps.findBuilds(commit),
    deps.isFinalized(commit),
  ]);

  const builds = commitBuilds.filter((build) => build.combinedStatusCheck);
  // Builds count even when their project has no repository to post to.
  const { state, description } = mapCommitStatus({ finalized, builds });
  const targetUrl = `${deps.baseUrl}/commits/${encodeURIComponent(commit.commitSha)}`;
  const connected = builds.filter(postsStatuses);
  // Only read the totals when there's a repository to post them to.
  const rows = connected.length > 0 ? await describeBuilds(builds, deps) : [];
  const allTotals = rows.map((row) => row.totals);
  const totals = allTotals.every((rowTotals) => rowTotals !== null)
    ? sumSnapshotTotals(allTotals)
    : null;
  const details = {
    title: renderTitle({ state, description }, totals),
    summary: renderSummary({ url: targetUrl, rows }),
  };
  let retryableError: unknown;

  for (const repoBuilds of groupByRepo(connected)) {
    const latest = latestOf(repoBuilds);

    try {
      await sendStatus(
        {
          // Every integration in the group can post to this repository.
          integration: latest.integration,
          request: {
            sha: commit.commitSha,
            state,
            context: COMBINED_CHECK_CONTEXT,
            description,
            targetUrl,
            details,
          },
          buildId: null,
          logContext: { commitSha: commit.commitSha, repo: latest.integration.repoIdentifier },
        },
        deps,
      );
    } catch (error) {
      // Post to the other repositories before retrying.
      retryableError ??= error;
    }
  }

  if (retryableError !== undefined) {
    throw retryableError;
  }
};
