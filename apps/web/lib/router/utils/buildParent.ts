import type { BuildParentSchema } from "@ovr/api/contracts/builds";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import type { StackedBuildDbSchema } from "@ovr/db/repository/stackedBuilds";
import type { WebLinks } from "@ovr/git-status/webLinks";

import { getBuildDisplayStatus } from "./buildStatus";

export const getPullRequestUrl = (
  pullRequestNumber: number | null,
  links: WebLinks | null,
): string | null => (pullRequestNumber && links?.pullRequestUrl(pullRequestNumber)) || null;

const toParentBuild = (
  build: NonNullable<BuildDbSchema>,
  links: WebLinks | null,
): BuildParentSchema["build"] => ({
  id: build.id,
  branch: build.branch,
  commitSha: build.commitSha,
  status: getBuildDisplayStatus(build),
  pullRequestNumber: build.pullRequestNumber,
  pullRequestUrl: getPullRequestUrl(build.pullRequestNumber, links),
});

type BuildParentInput = {
  stackedBuild: StackedBuildDbSchema;
  parentBuild: BuildDbSchema | null;
  links: WebLinks | null;
};

export const toBuildParent = ({
  stackedBuild,
  parentBuild,
  links,
}: BuildParentInput): BuildParentSchema => ({
  branch: stackedBuild.baseBranch,
  branchUrl: links?.branchUrl(stackedBuild.baseBranch) ?? null,
  status: stackedBuild.status,
  fallbackReason: stackedBuild.fallbackReason,
  build: parentBuild ? toParentBuild(parentBuild, links) : null,
});
