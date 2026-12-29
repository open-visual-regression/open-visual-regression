import path from "node:path";

import { describe, expect, test, vi } from "../../../__tests__/fixtures";
import { findBaseBranch } from "../baseBranch";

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
  test("should list the base branch's own commits, nearest first", async ({ repo }) => {
    repo.commit("main 1");
    repo.publish("main");
    repo.git("checkout", "-q", "-b", "a");
    const first = repo.commit("a 1");
    const second = repo.commit("a 2");
    repo.publish("a");
    repo.git("checkout", "-q", "-b", "b");
    repo.commit("b 1");

    const { base, output } = await find(repo.dir);

    expect(base).toEqual({ name: "a", commitShas: [second, first] });
    expect(output).toBe(`Comparing with a at ${second.slice(0, 7)}.`);
  });

  test("should leave out main-branch commits the base branch merged in", async ({ repo }) => {
    repo.commit("main 1");
    repo.git("checkout", "-q", "-b", "a");
    const first = repo.commit("a 1");
    repo.git("checkout", "-q", "main");
    repo.commit("main 2");
    repo.publish("main");
    repo.git("checkout", "-q", "a");
    repo.git("merge", "-q", "--no-edit", "main");
    const merge = repo.git("rev-parse", "HEAD");
    repo.publish("a");
    repo.git("checkout", "-q", "-b", "b");
    repo.commit("b 1");

    const { base } = await find(repo.dir);

    expect(base).toEqual({ name: "a", commitShas: [merge, first] });
  });

  test("should have no commits when the base branch was amended underneath", async ({ repo }) => {
    repo.commit("main 1");
    repo.publish("main");
    repo.git("checkout", "-q", "-b", "a");
    repo.commit("a 1");
    repo.git("checkout", "-q", "-b", "b");
    repo.commit("b 1");
    repo.git("checkout", "-q", "a");
    repo.git("commit", "-q", "--amend", "--allow-empty", "-m", "a 1, amended");
    repo.publish("a");
    repo.git("checkout", "-q", "b");

    const { base, output } = await find(repo.dir);

    expect(base).toEqual({ name: "a", commitShas: [] });
    expect(output).toContain("Rebase onto a to compare with it");
  });

  test("should leave out main-branch commits in a shallow clone of just the branch", async ({
    repo,
  }) => {
    repo.commit("main 1");
    repo.commit("main 2");
    repo.git("checkout", "-q", "-b", "a");
    repo.commit("a 1");
    repo.git("checkout", "-q", "-b", "b");
    repo.commit("b 1");
    repo.git("checkout", "-q", "a");
    repo.git("commit", "-q", "--amend", "--allow-empty", "-m", "a 1, amended");
    repo.git("clone", "-q", "--depth", "1", "--branch", "b", `file://${repo.dir}`, "clone");

    const { base } = await find(path.join(repo.dir, "clone"));

    expect(base).toEqual({ name: "a", commitShas: [] });
  });

  test("should name the base branch alone when it isn't fetched", async ({ repo }) => {
    repo.commit("main 1");
    repo.publish("main");

    const { base, output } = await find(repo.dir);

    expect(base).toEqual({ name: "a" });
    expect(output).toContain("origin/a was not found");
  });
});
