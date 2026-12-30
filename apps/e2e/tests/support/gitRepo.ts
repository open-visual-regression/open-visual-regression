import { execFileSync } from "node:child_process";

export type GitRepo = {
  dir: string;
  git: (...args: string[]) => string;
  commit: (message: string) => string;
  /** Points `origin/<branch>` at the current commit. */
  publish: (branch: string) => void;
};

export const createGitRepo = (dir: string): GitRepo => {
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: dir, encoding: "utf-8" }).trim();

  git("init", "-q", "-b", "main");
  git("config", "user.email", "e2e@ovr.test");
  git("config", "user.name", "E2E");
  git("config", "commit.gpgsign", "false");

  return {
    dir,
    git,
    commit: (message) => {
      git("commit", "-q", "--allow-empty", "-m", message);
      return git("rev-parse", "HEAD");
    },
    publish: (branch) => {
      git("update-ref", `refs/remotes/origin/${branch}`, "HEAD");
    },
  };
};
