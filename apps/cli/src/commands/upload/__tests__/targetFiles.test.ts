import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, test, vi } from "../../../__tests__/fixtures";
import { resolveTargetFiles } from "../targetFiles";

const button = {
  id: "button--default",
  title: "Button",
  name: "Default",
  importPath: "./src/Button.stories.tsx",
};

const createProject = async (dir: string): Promise<string> => {
  const projectDir = path.join(dir, "apps/web");
  await mkdir(path.join(projectDir, "src"), { recursive: true });
  await writeFile(path.join(projectDir, "src/Button.stories.tsx"), "");
  return projectDir;
};

describe("resolveTargetFiles", () => {
  test("resolves each story's file from the root of the repository", async ({ dir }) => {
    const projectDir = await createProject(dir);
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["add", "-A"], { cwd: dir });

    expect(await resolveTargetFiles({ targets: [button], cwd: projectDir })).toEqual([
      {
        id: "button--default",
        title: "Button",
        name: "Default",
        file: "apps/web/src/Button.stories.tsx",
      },
    ]);
  });

  test("leaves out a file git doesn't track", async ({ dir }) => {
    const projectDir = await createProject(dir);
    execFileSync("git", ["init", "-q"], { cwd: dir });

    expect(await resolveTargetFiles({ targets: [button], cwd: projectDir })).toEqual([
      { id: "button--default", title: "Button", name: "Default" },
    ]);
  });

  test("leaves out every file outside a git repository", async ({ dir }) => {
    const projectDir = await createProject(dir);
    const log = vi.fn<(message: string) => void>();

    expect(await resolveTargetFiles({ targets: [button], cwd: projectDir, log })).toEqual([
      { id: "button--default", title: "Button", name: "Default" },
    ]);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("could not list the files in git"));
  });
});
