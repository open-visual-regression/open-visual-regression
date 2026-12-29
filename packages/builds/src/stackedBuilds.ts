import { dbClient } from "@ovr/db/client";
import type { ParentBuildCandidate } from "@ovr/db/repository/builds";
import type { ParentBuildChoice, StackedBuildDbSchema } from "@ovr/db/repository/stackedBuilds";

type StackedBranches = {
  branch: string;
  baseBranch?: string;
  mainBranch: string;
};

export const resolveBaseBranch = ({
  branch,
  baseBranch,
  mainBranch,
}: StackedBranches): string | null => {
  if (!baseBranch || baseBranch === branch) {
    return null;
  }

  return baseBranch === mainBranch || branch === mainBranch ? null : baseBranch;
};

/** False when the build fell back to the main branch. */
export const isComparedWithParent = (
  stackedBuild: StackedBuildDbSchema | undefined,
): stackedBuild is StackedBuildDbSchema =>
  stackedBuild !== undefined && stackedBuild.fallbackReason === null;

const isInProgress = ({ processingStatus }: ParentBuildCandidate): boolean =>
  processingStatus === "queued" || processingStatus === "processing";

const chooseNearest = (
  [commitSha, ...earlierCommitShas]: string[],
  candidates: ParentBuildCandidate[],
): ParentBuildChoice | null => {
  if (!commitSha) {
    return { fallbackReason: "not_built" };
  }

  const builds = candidates.filter((build) => build.commitSha === commitSha);
  const captured = builds.find((build) => build.isCaptured);

  if (captured) {
    return { parentBuildId: captured.id };
  }

  if (builds.some((build) => isInProgress(build) && build.isUploaded)) {
    return null;
  }

  if (builds.some((build) => !isInProgress(build))) {
    return { fallbackReason: "build_failed" };
  }

  return chooseNearest(earlierCommitShas, candidates);
};

type StackedBuild = { projectId: string; branch: string; commitSha: string };

/** Null while the build to compare with is still having its snapshots taken. */
export const chooseParentBuild = async (
  build: StackedBuild,
  baseCommitShas: string[] | null,
): Promise<ParentBuildChoice | null> => {
  if (!baseCommitShas) {
    return { fallbackReason: "ref_not_found" };
  }

  const commitShas = baseCommitShas.filter((commitSha) => commitSha !== build.commitSha);

  if (commitShas.length === 0) {
    return { fallbackReason: "not_stacked" };
  }

  const project = await dbClient.projects.findById(build.projectId);

  if (!project) {
    throw new Error(`Project not found: ${build.projectId}`);
  }

  const candidates = await dbClient.builds.findParentBuildCandidates({
    projectId: project.id,
    commitShas,
    excludedBranches: [project.gitMainBranch, build.branch],
  });

  return chooseNearest(commitShas, candidates);
};
