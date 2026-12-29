import type { OnlyAffectedConfig } from "../../defineConfig";
import { listBranchCommits, resolveCommit } from "../../git";
import { findBranchPoint, isShallowClone, splitRemoteRef } from "./branchPoint";

const MAX_BASE_COMMITS = 100;

export type BaseBranch = { name: string; commitShas?: string[] };

type FindBaseBranchInput = {
  cwd: string;
  branch: string;
  baseBranch: string | undefined;
  mainBranch: string | undefined;
  config?: OnlyAffectedConfig;
  log?: (message: string) => void;
};

/** The base branch and its commits, unless that's the main branch. */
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
  const isShallow = await isShallowClone(cwd);
  const branchPoint = await findBranchPoint(cwd, baseRef, isShallow);

  if (branchPoint.status !== "found") {
    const reason =
      branchPoint.status === "failed"
        ? branchPoint.reason
        : `${baseRef} was not found; fetch it (e.g. actions/checkout with fetch-depth: 0)`;
    log(`Comparing with the main branch instead of ${baseBranch}: ${reason}.`);
    return { name: baseBranch };
  }

  if (mainRef) {
    await findBranchPoint(cwd, mainRef, isShallow);
  }

  const mainCommit = mainRef && (await resolveCommit(cwd, mainRef));
  const commitShas = await listBranchCommits(cwd, {
    head: branchPoint.commit,
    exclude: mainCommit || undefined,
    limit: MAX_BASE_COMMITS,
  });

  log(
    commitShas.length > 0
      ? `Comparing with ${baseBranch} at ${branchPoint.commit.slice(0, 7)}.`
      : `Comparing with the main branch instead of ${baseBranch}: this commit isn't based on any of its commits. Rebase onto ${baseBranch} to compare with it.`,
  );
  return { name: baseBranch, commitShas };
};
