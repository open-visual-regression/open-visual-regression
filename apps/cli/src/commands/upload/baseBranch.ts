import type { OnlyAffectedConfig } from "../../defineConfig";
import { listBranchCommits, resolveCommit } from "../../git";
import { findBranchPoint, splitRemoteRef } from "./branchPoint";

const MAX_BASE_COMMITS = 100;

export type BaseBranch = { baseBranch: string; baseCommitShas?: string[] };

type FindBaseBranchInput = {
  cwd: string;
  branch: string;
  baseBranch: string | undefined;
  mainBranch: string | undefined;
  config?: OnlyAffectedConfig;
  log?: (message: string) => void;
};

/** The branch this one is stacked on and its commits, unless it merges into the main branch. */
export const findBaseBranch = async ({
  cwd,
  branch,
  baseBranch,
  mainBranch,
  config,
  log = console.log,
}: FindBaseBranchInput): Promise<BaseBranch | undefined> => {
  if (!baseBranch || baseBranch === mainBranch || baseBranch === branch) {
    return undefined;
  }

  const mainRef = config?.mainRef ?? (mainBranch && `origin/${mainBranch}`);
  const remote = (mainRef && splitRemoteRef(mainRef)?.remote) ?? "origin";
  const baseRef = `${remote}/${baseBranch}`;
  const branchPoint = await findBranchPoint(cwd, baseRef);

  if (branchPoint.status !== "found") {
    const reason =
      branchPoint.status === "failed"
        ? branchPoint.reason
        : `${baseRef} was not found; fetch it (e.g. actions/checkout with fetch-depth: 0)`;
    log(`Comparing with the main branch instead of ${baseBranch}: ${reason}.`);
    return { baseBranch };
  }

  const mainCommit = mainRef && (await resolveCommit(cwd, mainRef));
  const baseCommitShas = await listBranchCommits(cwd, {
    head: branchPoint.commit,
    exclude: mainCommit || undefined,
    limit: MAX_BASE_COMMITS,
  });

  log(
    baseCommitShas.length > 0
      ? `Comparing with ${baseBranch} at ${branchPoint.commit.slice(0, 7)}.`
      : `Comparing with the main branch instead of ${baseBranch}: this commit isn't based on any of its commits. Rebase onto ${baseBranch} to compare with it.`,
  );
  return { baseBranch, baseCommitShas };
};
