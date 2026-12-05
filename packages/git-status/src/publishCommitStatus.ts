import type { StatusCheckSettings } from "@ovr/api/contracts/settings";
import { dbClient } from "@ovr/db/client";
import type {
  BuildProcessingStatus,
  BuildReviewStatus,
  GitAuthType,
  GitProvider,
} from "@ovr/db/schema";

import { resolveAdapter } from "./adapters";
import { resolveToken } from "./auth";
import { mapCommitStatus, send } from "./publisher";
import { sendStatus, type SendStatusDeps } from "./sendStatus";
import { getStatusCheckSettings } from "./statusCheckSettings";

type CommitKey = {
  organizationId: string;
  commitSha: string;
};

type Integration = {
  provider: GitProvider;
  repoIdentifier: string;
  authType: GitAuthType;
  encryptedToken: string | null;
};

type CommitBuild = {
  id: string;
  processingStatus: BuildProcessingStatus;
  reviewStatus: BuildReviewStatus;
  createdAt: string;
  combinedStatusCheck: boolean;
  integration: Integration | null;
};

type ConnectedBuild = CommitBuild & { integration: Integration };

export type PublishCommitStatusDeps = SendStatusDeps & {
  getSettings: () => Promise<StatusCheckSettings>;
  findBuilds: (commit: CommitKey) => Promise<CommitBuild[]>;
  isFinalized: (commit: CommitKey) => Promise<boolean>;
  baseUrl: string;
};

const defaultDeps = (): PublishCommitStatusDeps => ({
  getSettings: getStatusCheckSettings,
  findBuilds: dbClient.builds.findLatestForCommit,
  isFinalized: async (commit) => (await dbClient.commitFinalizations.find(commit)) !== undefined,
  recordPublication: dbClient.gitStatusPublications.record,
  resolveAdapter,
  resolveToken,
  send,
  baseUrl: process.env.BASE_URL ?? "http://localhost:3000",
});

const isConnected = (build: CommitBuild): build is ConnectedBuild => build.integration !== null;

const groupByRepo = (builds: ConnectedBuild[]): ConnectedBuild[][] => {
  const groups = new Map<string, ConnectedBuild[]>();
  for (const build of builds) {
    const key = `${build.integration.provider}:${build.integration.repoIdentifier}`;
    groups.set(key, [...(groups.get(key) ?? []), build]);
  }
  return [...groups.values()];
};

const latestOf = (builds: ConnectedBuild[]): ConnectedBuild =>
  builds.reduce((latest, build) => (build.createdAt > latest.createdAt ? build : latest));

export const publishCommitStatus = async (
  commit: CommitKey,
  deps: PublishCommitStatusDeps = defaultDeps(),
): Promise<void> => {
  const [settings, commitBuilds, finalized] = await Promise.all([
    deps.getSettings(),
    deps.findBuilds(commit),
    deps.isFinalized(commit),
  ]);

  // Projects can leave the combined check after the job was queued.
  const builds = commitBuilds.filter((build) => build.combinedStatusCheck);
  // Builds without a git integration count too, but have no repository to post to.
  const { state, description } = mapCommitStatus({ finalized, builds });
  const targetUrl = `${deps.baseUrl}/commits/${encodeURIComponent(commit.commitSha)}`;
  let retryableError: unknown;

  for (const repoBuilds of groupByRepo(builds.filter(isConnected))) {
    const latest = latestOf(repoBuilds);

    try {
      await sendStatus(
        {
          // Every integration in the group can post to this repository.
          integration: latest.integration,
          request: {
            sha: commit.commitSha,
            state,
            context: settings.context,
            description,
            targetUrl,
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
