import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { findUnaffectedTargets } from "../affected";
import { findBaseBuild } from "../baseBuild";

let repo: string;
let projectDir: string;

const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd: repo, encoding: "utf-8" }).trim();

const write = async (file: string, contents = file): Promise<void> => {
  await mkdir(path.join(repo, path.dirname(file)), { recursive: true });
  await writeFile(path.join(repo, file), contents);
};

const commitAll = (): string => {
  git("add", "-A");
  git("commit", "-q", "-m", "change");
  return git("rev-parse", "HEAD");
};

const STORIES = "/virtual:/@storybook/builder-vite/storybook-stories.js";

const targets = [
  { id: "button--default", title: "Button", name: "Default" },
  { id: "form--default", title: "Form", name: "Default" },
];

const writeStorybookBuild = async (): Promise<string> => {
  const storybookDir = path.join(projectDir, "storybook-static");
  await mkdir(storybookDir, { recursive: true });
  await writeFile(
    path.join(storybookDir, "index.json"),
    JSON.stringify({
      v: 5,
      entries: {
        "button--default": {
          id: "button--default",
          importPath: "./src/Button.stories.tsx",
          type: "story",
        },
        "form--default": {
          id: "form--default",
          importPath: "./src/Form.stories.tsx",
          type: "story",
        },
      },
    }),
  );
  await writeFile(
    path.join(storybookDir, "preview-stats.json"),
    JSON.stringify({
      modules: [
        { name: "./src/Button.stories.tsx", reasons: [{ moduleName: STORIES }] },
        { name: "./src/Form.stories.tsx", reasons: [{ moduleName: STORIES }] },
        { name: "./src/Form.tsx", reasons: [{ moduleName: "./src/Form.stories.tsx" }] },
        {
          name: "./../../node_modules/react/index.js",
          reasons: [{ moduleName: "./src/Form.tsx" }],
        },
        {
          name: STORIES,
          reasons: [{ moduleName: "/virtual:/@storybook/builder-vite/vite-app.js" }],
        },
      ],
    }),
  );
  return storybookDir;
};

type AncestorBuild = { id: string; commitSha: string } | null;

const clientFor = (build: AncestorBuild | Error) => ({
  builds: {
    findAncestorBuild: vi.fn<
      (input: { commitShas: string[] }) => Promise<{ build: AncestorBuild }>
    >(async () => {
      if (build instanceof Error) {
        throw build;
      }
      return { build };
    }),
  },
});

const run = async (
  client: ReturnType<typeof clientFor>,
  config?: Parameters<typeof findUnaffectedTargets>[0]["config"],
) => {
  const log = vi.fn<(message: string) => void>();
  const base = await findBaseBuild({ client: client as never, cwd: projectDir, log });
  const unaffected = await findUnaffectedTargets({
    base,
    storybookDir: await writeStorybookBuild(),
    cwd: projectDir,
    targets,
    config,
    log,
  });
  return { unaffected, output: log.mock.calls.map(([line]) => line).join("\n") };
};

beforeEach(async () => {
  repo = await realpath(await mkdtemp(path.join(tmpdir(), "ovr-cli-affected-")));
  projectDir = path.join(repo, "apps/web");
  git("init", "-q", "-b", "main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  git("config", "commit.gpgsign", "false");
  await write(".gitignore", "storybook-static\n");
  await write("apps/web/package.json", "{}");
  for (const file of ["Button.stories.tsx", "Form.stories.tsx", "Form.tsx"]) {
    await write(`apps/web/src/${file}`);
  }
});

afterEach(async () => {
  await rm(repo, { recursive: true, force: true });
});

describe("findUnaffectedTargets", () => {
  it("returns the stories nothing changed since the last main-branch build can affect", async () => {
    const base = commitAll();
    await write("apps/web/src/Form.tsx", "changed");
    commitAll();
    const client = clientFor({ id: "build-1", commitSha: base });

    const { unaffected, output } = await run(client);

    expect(unaffected).toEqual(["button--default"]);
    expect(output).toContain("1 of 2 stories are affected by 1 changed file(s)");
    expect(output).toContain("apps/web/src/Form.stories.tsx (via apps/web/src/Form.tsx)");
    expect(client.builds.findAncestorBuild).toHaveBeenCalledWith({
      commitShas: [git("rev-parse", "HEAD"), base],
    });
  });

  it("counts uncommitted changes, since the build was made from the working tree", async () => {
    const base = commitAll();
    await write("apps/web/src/Form.tsx", "uncommitted");

    const { unaffected } = await run(clientFor({ id: "build-1", commitSha: base }));

    expect(unaffected).toEqual(["button--default"]);
  });

  it("captures everything when there is no main-branch build to compare against", async () => {
    commitAll();

    const { unaffected, output } = await run(clientFor(null));

    expect(unaffected).toEqual([]);
    expect(output).toContain("Capturing every story: no successful main-branch build");
  });

  it("captures everything when the server cannot look up a build", async () => {
    commitAll();

    const { unaffected, output } = await run(clientFor(new Error("Not Found")));

    expect(unaffected).toEqual([]);
    expect(output).toContain("the server could not find a build to compare against (Not Found)");
  });

  it("captures everything when the server returns a build outside this commit's history", async () => {
    commitAll();

    const { unaffected, output } = await run(
      clientFor({ id: "build-1", commitSha: "--output=/tmp/ovr-owned" }),
    );

    expect(unaffected).toEqual([]);
    expect(output).toContain("the server returned a build that is not in this commit's history");
  });

  it("captures everything when the tracer cannot explain a change", async () => {
    const base = commitAll();
    await write("bun.lock", "changed");

    const { unaffected, output } = await run(clientFor({ id: "build-1", commitSha: base }));

    expect(unaffected).toEqual([]);
    expect(output).toContain("Capturing every story: dependencies changed (bun.lock)");
  });

  describe("when the lockfile changes", () => {
    const yarnLock = (packages: Record<string, string>): string =>
      [
        "# yarn lockfile v1",
        ...Object.entries(packages).map(
          ([name, version]) => `\n${name}@^${version}:\n  version "${version}"`,
        ),
      ].join("\n");

    it("skips stories when no package the Storybook bundles changed", async () => {
      await write("yarn.lock", yarnLock({ react: "18.3.1", electron: "30.0.1" }));
      const base = commitAll();
      await write("yarn.lock", yarnLock({ react: "18.3.1", electron: "30.0.2" }));
      commitAll();

      const { unaffected, output } = await run(clientFor({ id: "build-1", commitSha: base }));

      expect(unaffected).toEqual(["button--default", "form--default"]);
      expect(output).toContain(
        "yarn.lock changed only packages the Storybook does not bundle: electron.",
      );
    });

    it("captures everything when a bundled package changed", async () => {
      await write("yarn.lock", yarnLock({ react: "18.3.1" }));
      const base = commitAll();
      await write("yarn.lock", yarnLock({ react: "18.3.2" }));

      const { unaffected, output } = await run(clientFor({ id: "build-1", commitSha: base }));

      expect(unaffected).toEqual([]);
      expect(output).toContain("Capturing every story: dependencies changed (yarn.lock: react)");
    });

    it("compares against an empty lockfile when the base commit has none", async () => {
      const base = commitAll();
      await write("yarn.lock", yarnLock({ react: "18.3.1" }));

      const { unaffected } = await run(clientFor({ id: "build-1", commitSha: base }));

      expect(unaffected).toEqual([]);
    });
  });

  it("resolves config globs from the directory ovr runs in", async () => {
    const base = commitAll();
    await write("apps/web/public/logo.png", "new");

    const { unaffected, output } = await run(clientFor({ id: "build-1", commitSha: base }), {
      externals: ["public/**"],
    });

    expect(unaffected).toEqual([]);
    expect(output).toContain('apps/web/public/logo.png matches "externals"');
  });

  it("ignores changes matching untraced globs", async () => {
    const base = commitAll();
    await write("apps/web/fixtures/data.json", "changed");

    const { unaffected } = await run(clientFor({ id: "build-1", commitSha: base }), {
      untraced: ["fixtures/**"],
    });

    expect(unaffected).toEqual(["button--default", "form--default"]);
  });

  describe("files outside the module graph", () => {
    const manifest = (fields: Record<string, unknown>): string =>
      JSON.stringify({ name: "web", private: true, ...fields }, null, 2);

    it("skips stories when a manifest's scripts are all that changed", async () => {
      await write("apps/web/.storybook/main.ts", "export default {};");
      await write("apps/web/package.json", manifest({ scripts: { build: "vite build" } }));
      const base = commitAll();
      await write(
        "apps/web/package.json",
        manifest({ scripts: { build: "vite build --mode ci" } }),
      );
      await write("apps/web/project.json", "{}");
      commitAll();

      const { unaffected } = await run(clientFor({ id: "build-1", commitSha: base }));

      expect(unaffected).toEqual(["button--default", "form--default"]);
    });

    it("captures everything when a manifest's exports changed", async () => {
      await write("apps/web/.storybook/main.ts", "export default {};");
      await write("apps/web/package.json", manifest({ exports: "./src/index.ts" }));
      const base = commitAll();
      await write("apps/web/package.json", manifest({ exports: "./dist/index.js" }));

      const { unaffected, output } = await run(clientFor({ id: "build-1", commitSha: base }));

      expect(unaffected).toEqual([]);
      expect(output).toContain(
        "Capturing every story: package manifest changed (apps/web/package.json: exports)",
      );
    });

    it("resolves static folders from the directory ovr runs in", async () => {
      await write("apps/web/.storybook/main.ts", "export default {};");
      const base = commitAll();
      await write("apps/web/assets/logo.png", "new");

      const { unaffected, output } = await run(clientFor({ id: "build-1", commitSha: base }), {
        staticDirs: ["./assets/"],
      });

      expect(unaffected).toEqual([]);
      expect(output).toContain(
        "apps/web/assets/logo.png is in the Storybook static folder apps/web/assets",
      );
    });

    it("reads static folders from the Storybook main config", async () => {
      await write("apps/web/.storybook/main.ts", 'export default { staticDirs: ["../public"] };');
      const base = commitAll();
      await write("apps/web/public/logo.png", "new");

      const { unaffected } = await run(clientFor({ id: "build-1", commitSha: base }));

      expect(unaffected).toEqual([]);
    });
  });

  it("captures everything outside a git repository", async () => {
    await rm(path.join(repo, ".git"), { recursive: true, force: true });

    const { unaffected, output } = await run(clientFor(null));

    expect(unaffected).toEqual([]);
    expect(output).toContain("could not read the git history");
  });
});
