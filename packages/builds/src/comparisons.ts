import { dbClient } from "@ovr/db/client";
import type { ComparisonChoice } from "@ovr/db/repository/buildComparisons";
import type { ComparisonCandidate } from "@ovr/db/repository/builds";

type StackedBranches = {
  branch: string;
  baseBranch?: string;
  mainBranch: string;
};

export const resolveBaseBranch = ({
  branch,
  baseBranch,
  mainBranch,
}: StackedBranches): string | null =>
  !baseBranch || baseBranch === mainBranch || baseBranch === branch || branch === mainBranch
    ? null
    : baseBranch;

const isInProgress = ({ processingStatus }: ComparisonCandidate): boolean =>
  processingStatus === "queued" || processingStatus === "processing";

const chooseNearest = (
  [commitSha, ...earlierCommitShas]: string[],
  candidates: ComparisonCandidate[],
): ComparisonChoice => {
  if (!commitSha) {
    return { fallbackReason: "not_built" };
  }

  const builds = candidates.filter((build) => build.commitSha === commitSha);
  const captured = builds.find((build) => build.isCaptured);
  if (captured) {
    return { comparisonBuildId: captured.id };
  }

  if (builds.some((build) => isInProgress(build) && build.isUploaded)) {
    return { fallbackReason: "not_built" };
  }

  if (builds.some((build) => !isInProgress(build))) {
    return { fallbackReason: "build_failed" };
  }

  return chooseNearest(earlierCommitShas, candidates);
};

type ComparedBuild = { projectId: string; branch: string; commitSha: string };

export const chooseComparison = async (
  build: ComparedBuild,
  baseCommitShas: string[] | null,
): Promise<ComparisonChoice> => {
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

  const candidates = await dbClient.builds.findComparisonCandidates({
    projectId: project.id,
    commitShas,
    excludedBranches: [project.gitMainBranch, build.branch],
  });

  return chooseNearest(commitShas, candidates);
};
