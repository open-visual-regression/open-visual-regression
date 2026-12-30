import type { BuildStatus, BuildParentSchema } from "@ovr/api/contracts/builds";
import type { BuildDbSchema } from "@ovr/db/repository/builds";
import type { StackedBuildDbSchema } from "@ovr/db/repository/stackedBuilds";
import type { WebLinks } from "@ovr/git-status/webLinks";

import { isWaitingForParent } from "./buildStatus";

type BuildParentInput = {
  stackedBuild: StackedBuildDbSchema;
  status: BuildStatus;
  parentBuild: BuildDbSchema | null;
  links: WebLinks | null;
};

export const toBuildParent = ({
  stackedBuild,
  status,
  parentBuild,
  links,
}: BuildParentInput): BuildParentSchema => ({
  branch: stackedBuild.baseBranch,
  branchUrl: links?.branchUrl(stackedBuild.baseBranch) ?? null,
  status: isWaitingForParent(status, stackedBuild) ? "waiting" : "resolved",
  fallbackReason: stackedBuild.fallbackReason,
  build: parentBuild
    ? { id: parentBuild.id, branch: parentBuild.branch, commitSha: parentBuild.commitSha }
    : null,
});
