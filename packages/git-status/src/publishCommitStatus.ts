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

type CommitBuild = {
  id: string;
  branch: string;
  processingStatus: BuildProcessingStatus;
  reviewStatus: BuildReviewStatus;
  createdAt: string;
  integration: {
    provider: GitProvider;
    repoIdentifier: string;
    authType: GitAuthType;
    encryptedToken: string | null;
  };
};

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

const groupByRepo = (builds: CommitBuild[]): CommitBuild[][] => {
  const groups = new Map<string, CommitBuild[]>();
  for (const build of builds) {
    const key = `${build.integration.provider}:${build.integration.repoIdentifier}`;
    groups.set(key, [...(groups.get(key) ?? []), build]);
  }
  return [...groups.values()];
};

const latestOf = (builds: CommitBuild[]): CommitBuild =>
  builds.reduce((latest, build) => (build.createdAt > latest.createdAt ? build : latest));

// Posts one status for all of a commit's builds, to each repository they report to. The link
// goes to the builds page filtered on the branch, so it shows every project's build together.
export const publishCommitStatus = async (
  commit: CommitKey,
  deps: PublishCommitStatusDeps = defaultDeps(),
): Promise<void> => {
  const settings = await deps.getSettings();
  // Turned off since the job was queued: each build posts its own status again.
  if (!settings.combined) {
    return;
  }

  const [builds, finalized] = await Promise.all([
    deps.findBuilds(commit),
    deps.isFinalized(commit),
  ]);

  let retryableError: unknown;

  for (const repoBuilds of groupByRepo(builds)) {
    const latest = latestOf(repoBuilds);
    const { state, description } = mapCommitStatus({ finalized, builds: repoBuilds });
    const targetUrl = `${deps.baseUrl}/builds?${new URLSearchParams({ branch: latest.branch })}`;

    try {
      await sendStatus(
        {
          // Every project in the group reports to this repository, so any of their
          // integrations can post to it.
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
