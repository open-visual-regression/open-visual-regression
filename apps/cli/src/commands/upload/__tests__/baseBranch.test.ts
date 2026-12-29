import { execFileSync } from "node:child_process";

import { describe, expect, test, vi } from "../../../__tests__/fixtures";
import { findBaseBranch } from "../baseBranch";

const git = (cwd: string, ...args: string[]): string =>
  execFileSync("git", args, { cwd, encoding: "utf-8" }).trim();

const initRepo = (cwd: string): void => {
  git(cwd, "init", "-q", "-b", "main");
  git(cwd, "config", "user.email", "test@example.com");
  git(cwd, "config", "user.name", "Test");
  git(cwd, "config", "commit.gpgsign", "false");
};

const commit = (cwd: string, message: string): string => {
  git(cwd, "commit", "-q", "--allow-empty", "-m", message);
  return git(cwd, "rev-parse", "HEAD");
};

// Pushes the current branch, as far as this clone can tell.
const publish = (cwd: string, branch: string): void => {
  git(cwd, "update-ref", `refs/remotes/origin/${branch}`, "HEAD");
};

const find = async (cwd: string) => {
  const log = vi.fn<(message: string) => void>();
  const base = await findBaseBranch({
    cwd,
    branch: "b",
    baseBranch: "a",
    mainBranch: "main",
    log,
  });
  return { base, output: log.mock.calls.map(([line]) => line).join("\n") };
};

describe("findBaseBranch", () => {
  test("should list the base branch's own commits, nearest first", async ({ dir }) => {
    initRepo(dir);
    commit(dir, "main 1");
    publish(dir, "main");
    git(dir, "checkout", "-q", "-b", "a");
    const first = commit(dir, "a 1");
    const second = commit(dir, "a 2");
    publish(dir, "a");
    git(dir, "checkout", "-q", "-b", "b");
    commit(dir, "b 1");

    const { base, output } = await find(dir);

    expect(base).toEqual({ baseBranch: "a", baseCommitShas: [second, first] });
    expect(output).toBe(`Comparing with a at ${second.slice(0, 7)}.`);
  });

  test("should leave out main-branch commits the base branch merged in", async ({ dir }) => {
    initRepo(dir);
    commit(dir, "main 1");
    git(dir, "checkout", "-q", "-b", "a");
    const first = commit(dir, "a 1");
    git(dir, "checkout", "-q", "main");
    commit(dir, "main 2");
    publish(dir, "main");
    git(dir, "checkout", "-q", "a");
    git(dir, "merge", "-q", "--no-edit", "main");
    const merge = git(dir, "rev-parse", "HEAD");
    publish(dir, "a");
    git(dir, "checkout", "-q", "-b", "b");
    commit(dir, "b 1");

    const { base } = await find(dir);

    expect(base).toEqual({ baseBranch: "a", baseCommitShas: [merge, first] });
  });

  test("should have no commits when the base branch was amended underneath", async ({ dir }) => {
    initRepo(dir);
    commit(dir, "main 1");
    publish(dir, "main");
    git(dir, "checkout", "-q", "-b", "a");
    commit(dir, "a 1");
    git(dir, "checkout", "-q", "-b", "b");
    commit(dir, "b 1");
    git(dir, "checkout", "-q", "a");
    git(dir, "commit", "-q", "--amend", "--allow-empty", "-m", "a 1, amended");
    publish(dir, "a");
    git(dir, "checkout", "-q", "b");

    const { base, output } = await find(dir);

    expect(base).toEqual({ baseBranch: "a", baseCommitShas: [] });
    expect(output).toContain("Rebase onto a to compare with it");
  });

  test("should name the base branch alone when it isn't fetched", async ({ dir }) => {
    initRepo(dir);
    commit(dir, "main 1");
    publish(dir, "main");

    const { base, output } = await find(dir);

    expect(base).toEqual({ baseBranch: "a" });
    expect(output).toContain("origin/a was not found");
  });
});
