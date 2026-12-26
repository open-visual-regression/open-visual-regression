import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resolveTargetFiles } from "../targetFiles";

const SOURCE = `import { Button } from "./Button";

export const Default = {};
`;

let dir: string;
let projectDir: string;

const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd: dir, encoding: "utf-8" }).trim();

const button = {
  id: "button--default",
  title: "Button",
  name: "Default",
  importPath: "./src/Button.stories.tsx",
};

beforeEach(async () => {
  dir = await realpath(await mkdtemp(path.join(tmpdir(), "ovr-cli-target-files-")));
  projectDir = path.join(dir, "apps/web");
  await mkdir(path.join(projectDir, "src"), { recursive: true });
  await writeFile(path.join(projectDir, "src/Button.stories.tsx"), SOURCE);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("resolveTargetFiles", () => {
  it("resolves each story's file and line from the root of the repository", async () => {
    git("init", "-q");
    git("add", "-A");

    expect(await resolveTargetFiles({ targets: [button], cwd: projectDir })).toEqual({
      targets: [
        {
          id: "button--default",
          title: "Button",
          name: "Default",
          file: "apps/web/src/Button.stories.tsx",
          line: 3,
        },
      ],
      files: [
        {
          absolutePath: path.join(projectDir, "src/Button.stories.tsx"),
          file: "apps/web/src/Button.stories.tsx",
        },
      ],
    });
  });

  it("leaves out a file git doesn't track", async () => {
    git("init", "-q");

    expect(await resolveTargetFiles({ targets: [button], cwd: projectDir })).toEqual({
      targets: [{ id: "button--default", title: "Button", name: "Default" }],
      files: [],
    });
  });

  it("leaves out every file outside a git repository", async () => {
    const log = vi.fn<(message: string) => void>();

    expect(await resolveTargetFiles({ targets: [button], cwd: projectDir, log })).toEqual({
      targets: [{ id: "button--default", title: "Button", name: "Default" }],
      files: [],
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("could not list the files in git"));
  });
});
