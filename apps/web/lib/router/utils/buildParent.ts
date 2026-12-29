import type { BuildParentSchema } from "@ovr/api/contracts/builds";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import type { StackedBuildDbSchema } from "@ovr/db/repository/stackedBuilds";
import type { WebLinks } from "@ovr/git-status/webLinks";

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
  build: parentBuild
    ? { id: parentBuild.id, branch: parentBuild.branch, commitSha: parentBuild.commitSha }
    : null,
});
