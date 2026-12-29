import {
  deepenCurrentHistory,
  deepenHistory,
  findMergeBase,
  isShallowRepository,
  resolveCommit,
} from "../../git";

// How much more history to fetch, in turn, when a shallow clone doesn't reach the merge base.
const DEEPEN_STEPS = [100, 1000];

export type BranchPoint =
  | { status: "found"; commit: string }
  | { status: "ref_not_found" }
  | { status: "failed"; reason: string };

type RemoteRef = { remote: string; branch: string };

export const splitRemoteRef = (ref: string): RemoteRef | undefined => {
  const match = /^(?:refs\/remotes\/)?([^/]+)\/(.+)$/.exec(ref);
  return match ? { remote: match[1]!, branch: match[2]! } : undefined;
};

export const isShallowClone = (cwd: string): Promise<boolean> =>
  isShallowRepository(cwd).catch(() => false);

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message.split("\n")[0]! : String(error);

const findMergeBaseWith = async (cwd: string, ref: string): Promise<string | undefined> => {
  const commit = await resolveCommit(cwd, ref);
  return commit && (await findMergeBase(cwd, "HEAD", commit));
};

const deepenToMergeBase = async (
  cwd: string,
  ref: string,
  { remote, branch }: RemoteRef,
  [depth, ...deeper]: number[],
): Promise<string | undefined> => {
  if (!depth) {
    return undefined;
  }

  await deepenHistory(cwd, remote, branch, depth);

  const mergeBase = await findMergeBaseWith(cwd, ref);

  if (mergeBase) {
    return mergeBase;
  }

  // Newer versions of git only deepen the history of the branch they fetch.
  await deepenCurrentHistory(cwd, remote, depth);

  return (
    (await findMergeBaseWith(cwd, ref)) ??
    (await deepenToMergeBase(cwd, ref, { remote, branch }, deeper))
  );
};

/**
 * Where this commit's history left `ref`, fetching more of it when the clone is shallow. Fetching
 * can complete a shallow clone, so pass `isShallow` when looking up more than one ref.
 */
export const findBranchPoint = async (
  cwd: string,
  ref: string,
  isShallow?: boolean,
): Promise<BranchPoint> => {
  const local = await findMergeBaseWith(cwd, ref);

  if (local) {
    return { status: "found", commit: local };
  }

  const remoteRef = splitRemoteRef(ref);

  if (remoteRef && (isShallow ?? (await isShallowClone(cwd)))) {
    try {
      const fetched = await deepenToMergeBase(cwd, ref, remoteRef, DEEPEN_STEPS);

      if (fetched) {
        return { status: "found", commit: fetched };
      }
    } catch (error) {
      return {
        status: "failed",
        reason: `this is a shallow clone, and fetching more history to find the merge base with ${ref} failed (${describeError(error)})`,
      };
    }
  }

  return (await resolveCommit(cwd, ref))
    ? { status: "failed", reason: `${ref} shares no history with this commit here` }
    : { status: "ref_not_found" };
};
