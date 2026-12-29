import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const git = async (cwd: string, args: string[]): Promise<string> => {
  const { stdout } = await execFileAsync("git", args, { cwd, maxBuffer: 64 * 1024 * 1024 });
  return stdout;
};

const splitNul = (output: string): string[] => output.split("\0").filter(Boolean);

export const getRepoRoot = async (cwd: string): Promise<string> =>
  (await git(cwd, ["rev-parse", "--show-toplevel"])).trim();

export const listTrackedFiles = async (cwd: string): Promise<string[]> =>
  splitNul(await git(await getRepoRoot(cwd), ["ls-files", "-z"]));

export const isShallowRepository = async (cwd: string): Promise<boolean> =>
  (await git(cwd, ["rev-parse", "--is-shallow-repository"])).trim() === "true";

export const listAncestorCommits = async (
  cwd: string,
  head: string,
  limit: number,
): Promise<string[]> =>
  (await git(cwd, ["rev-list", `--max-count=${limit}`, "--end-of-options", head]))
    .split("\n")
    .filter(Boolean);

type BranchCommitsInput = { head: string; exclude?: string; limit: number };

/** The commits made on a branch itself, newest first, leaving out what it merged in. */
export const listBranchCommits = async (
  cwd: string,
  { head, exclude, limit }: BranchCommitsInput,
): Promise<string[]> =>
  (
    await git(cwd, [
      "rev-list",
      "--first-parent",
      `--max-count=${limit}`,
      "--end-of-options",
      head,
      ...(exclude ? [`^${exclude}`] : []),
    ])
  )
    .split("\n")
    .filter(Boolean);

/** The commit `ref` names, or undefined when it names none here. */
export const resolveCommit = async (cwd: string, ref: string): Promise<string | undefined> => {
  try {
    return (
      await git(cwd, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${ref}^{commit}`])
    ).trim();
  } catch {
    return undefined;
  }
};

/** The best common ancestor of two commits, or undefined when they share no history here. */
export const findMergeBase = async (
  cwd: string,
  a: string,
  b: string,
): Promise<string | undefined> => {
  try {
    return (await git(cwd, ["merge-base", "--end-of-options", a, b])).trim() || undefined;
  } catch {
    return undefined;
  }
};

export const isAncestor = async (
  cwd: string,
  ancestor: string,
  commit: string,
): Promise<boolean> => {
  try {
    await git(cwd, ["merge-base", "--is-ancestor", "--end-of-options", ancestor, commit]);
    return true;
  } catch {
    return false;
  }
};

export const countCommits = async (cwd: string, from: string, to: string): Promise<number> =>
  Number((await git(cwd, ["rev-list", "--count", "--end-of-options", `${from}..${to}`])).trim());

/** Fetches `depth` more commits of history for a shallow clone, and the branch's latest commit. */
export const deepenHistory = async (
  cwd: string,
  remote: string,
  branch: string,
  depth: number,
): Promise<void> => {
  await git(cwd, [
    "fetch",
    "--quiet",
    "--no-tags",
    `--deepen=${depth}`,
    "--end-of-options",
    remote,
    `+refs/heads/${branch}:refs/remotes/${remote}/${branch}`,
  ]);
};

/** Fetches `depth` more commits of the current commit's own history for a shallow clone. */
export const deepenCurrentHistory = async (
  cwd: string,
  remote: string,
  depth: number,
): Promise<void> => {
  const head = (await git(cwd, ["rev-parse", "HEAD"])).trim();
  await git(cwd, [
    "fetch",
    "--quiet",
    "--no-tags",
    `--deepen=${depth}`,
    "--end-of-options",
    remote,
    head,
  ]);
};

export const listChangedFiles = async (cwd: string, base: string): Promise<string[]> => {
  const root = await getRepoRoot(cwd);
  const [changed, untracked] = await Promise.all([
    git(root, ["diff", "--name-only", "--no-renames", "-z", "--end-of-options", base, "--"]),
    git(root, ["ls-files", "--others", "--exclude-standard", "-z"]),
  ]);

  return [...new Set([...splitNul(changed), ...splitNul(untracked)])];
};

export const readFileAtCommit = async (
  cwd: string,
  commit: string,
  file: string,
): Promise<string | undefined> => {
  const root = await getRepoRoot(cwd);
  const listed = await git(root, [
    "ls-tree",
    "--name-only",
    "--end-of-options",
    commit,
    "--",
    file,
  ]);
  if (!listed.trim()) {
    return undefined;
  }
  return git(root, ["show", "--end-of-options", `${commit}:${file}`]);
};
