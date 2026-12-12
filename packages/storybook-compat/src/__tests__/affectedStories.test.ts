import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { findAffectedStories } from "../affectedStories";
import type { AffectedStoriesInput } from "../affectedStories";

type Graph = Record<string, (string | null)[]>;

let repoRoot: string;

const webDir = (): string => path.join(repoRoot, "apps/web");

const createRepo = async (files: string[]): Promise<string> => {
  repoRoot = await realpath(await mkdtemp(path.join(tmpdir(), "ovr-affected-stories-")));

  for (const file of [
    "package.json",
    "apps/web/package.json",
    "packages/ui/package.json",
    ...files,
  ]) {
    await mkdir(path.join(repoRoot, path.dirname(file)), { recursive: true });
    await writeFile(path.join(repoRoot, file), "");
  }

  return repoRoot;
};

const writeBuild = async (
  graph: Graph,
  entries: { id: string; importPath: string; type?: string }[],
  options: { stats?: boolean; version?: string; nested?: Record<string, string[]> } = {},
): Promise<string> => {
  const storybookDir = path.join(repoRoot, "apps/web/storybook-static");
  await mkdir(storybookDir, { recursive: true });
  await writeFile(
    path.join(storybookDir, "index.json"),
    JSON.stringify({
      v: 5,
      entries: Object.fromEntries(
        entries.map((entry) => [entry.id, { title: "T", name: "N", type: "story", ...entry }]),
      ),
    }),
  );

  if (options.stats !== false) {
    const modules = Object.entries(graph).map(([name, reasons]) => ({
      id: name,
      name,
      reasons: reasons.map((moduleName) => ({ moduleName })),
      modules: options.nested?.[name]?.map((inner) => ({
        name: inner,
        reasons: graph[inner]?.map((moduleName) => ({ moduleName })),
      })),
    }));
    await writeFile(
      path.join(storybookDir, "preview-stats.json"),
      JSON.stringify({ version: options.version, modules }),
    );
  }

  return storybookDir;
};

const STORIES_INDEX = "/virtual:/@storybook/builder-vite/storybook-stories.js";

const viteGraph: Graph = {
  [STORIES_INDEX]: ["/virtual:/@storybook/builder-vite/vite-app.js"],
  "./src/Button.stories.tsx": [STORIES_INDEX],
  "./src/Form.stories.tsx": [STORIES_INDEX],
  "./src/Button.tsx": ["./src/Button.stories.tsx", "./src/Form.tsx"],
  "./src/Form.tsx": ["./src/Form.stories.tsx"],
  "./../../packages/ui/src/utils.ts": ["./src/Button.tsx"],
  "./src/globals.css": ["./.storybook/preview.tsx"],
  "./../../node_modules/.pnpm/clsx@2.1.1/node_modules/clsx/dist/clsx.mjs": [
    "./../../packages/ui/src/utils.ts",
  ],
  "./../../node_modules/react/index.js": ["./src/Button.tsx"],
};

const viteEntries = [
  { id: "button--primary", importPath: "./src/Button.stories.tsx" },
  { id: "button--secondary", importPath: "./src/Button.stories.tsx" },
  { id: "form--default", importPath: "./src/Form.stories.tsx" },
];

const viteRepoFiles = [
  "apps/web/src/Button.stories.tsx",
  "apps/web/src/Form.stories.tsx",
  "apps/web/src/Button.tsx",
  "apps/web/src/Form.tsx",
  "apps/web/src/globals.css",
  "apps/web/.storybook/preview.tsx",
  "packages/ui/src/utils.ts",
];

const trace = async (
  changedFiles: string[],
  options: Partial<AffectedStoriesInput> = {},
): Promise<Awaited<ReturnType<typeof findAffectedStories>>> => {
  await createRepo(viteRepoFiles);
  const storybookDir = await writeBuild(viteGraph, viteEntries);
  return findAffectedStories({
    storybookDir,
    projectDir: webDir(),
    repoRoot,
    changedFiles,
    ...options,
  });
};

afterEach(async () => {
  await rm(repoRoot, { recursive: true, force: true });
});

describe("findAffectedStories", () => {
  it("follows a change in another package up to every story file that imports it", async () => {
    const result = await trace(["packages/ui/src/utils.ts"]);

    expect(result).toEqual({
      mode: "some",
      storyIds: ["button--primary", "button--secondary", "form--default"],
      storyFiles: [
        {
          file: "apps/web/src/Button.stories.tsx",
          storyIds: ["button--primary", "button--secondary"],
          via: [
            "packages/ui/src/utils.ts",
            "apps/web/src/Button.tsx",
            "apps/web/src/Button.stories.tsx",
          ],
        },
        {
          file: "apps/web/src/Form.stories.tsx",
          storyIds: ["form--default"],
          via: [
            "packages/ui/src/utils.ts",
            "apps/web/src/Button.tsx",
            "apps/web/src/Form.tsx",
            "apps/web/src/Form.stories.tsx",
          ],
        },
      ],
      ignoredFiles: [],
      unbundledDependencies: [],
    });
  });

  it("only picks the story files a change reaches", async () => {
    const result = await trace(["apps/web/src/Form.tsx"]);

    expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
  });

  it("picks every story in a changed story file", async () => {
    const result = await trace(["apps/web/src/Button.stories.tsx"]);

    expect(result).toMatchObject({
      mode: "some",
      storyIds: ["button--primary", "button--secondary"],
    });
  });

  it("captures everything when a changed module renders around every story", async () => {
    const result = await trace(["apps/web/src/globals.css"]);

    expect(result).toEqual({
      mode: "all",
      reason: "apps/web/src/globals.css is loaded by apps/web/.storybook/preview.tsx",
      trigger: "apps/web/src/globals.css",
    });
  });

  it("captures everything when a changed module is an entry nothing imports", async () => {
    await createRepo([...viteRepoFiles, "apps/web/src/setup.ts"]);
    const storybookDir = await writeBuild({ ...viteGraph, "./src/setup.ts": [] }, viteEntries);

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: ["apps/web/src/setup.ts"],
    });

    expect(result).toMatchObject({ mode: "all", trigger: "apps/web/src/setup.ts" });
  });

  it("captures everything when Storybook configuration outside the graph changes", async () => {
    const result = await trace(["apps/web/.storybook/preview.tsx"]);

    expect(result).toMatchObject({ mode: "all" });
  });

  it("ignores code that no story imports, since it cannot render", async () => {
    const result = await trace([
      "apps/web/src/server.ts",
      "packages/ui/src/__tests__/utils.test.ts",
    ]);

    expect(result).toEqual({
      mode: "some",
      storyIds: [],
      storyFiles: [],
      ignoredFiles: ["apps/web/src/server.ts", "packages/ui/src/__tests__/utils.test.ts"],
      unbundledDependencies: [],
    });
  });

  it("captures everything for a non-code file in a bundled package when the static folders are unknown", async () => {
    const result = await trace(["packages/ui/src/tokens.json"]);

    expect(result).toMatchObject({ mode: "all" });
    expect(result.mode === "all" && result.reason).toContain("packages/ui/src/tokens.json");
    expect(result.mode === "all" && result.reason).toContain(
      "no Storybook main config was found in apps/web/.storybook",
    );
  });

  it.each([
    "packages/ui/src/tokens.css",
    "packages/ui/src/Modal.module.css",
    "packages/ui/src/theme.scss",
    "packages/ui/src/form.sass",
    "packages/ui/src/form.less",
    "packages/ui/src/form.styl",
    "packages/ui/src/form.pcss",
  ])("ignores the stylesheet %s that no story imports, since it cannot render", async (file) => {
    const result = await trace([file]);

    expect(result).toMatchObject({
      mode: "some",
      storyIds: [],
      storyFiles: [],
      ignoredFiles: [file],
    });
  });

  it("follows a changed stylesheet up to the stories that import it", async () => {
    await createRepo([...viteRepoFiles, "packages/ui/src/button.css"]);
    const storybookDir = await writeBuild(
      { ...viteGraph, "./../../packages/ui/src/button.css": ["./src/Form.tsx"] },
      viteEntries,
    );

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: ["packages/ui/src/button.css"],
    });

    expect(result).toMatchObject({
      mode: "some",
      storyIds: ["form--default"],
      storyFiles: [
        {
          file: "apps/web/src/Form.stories.tsx",
          via: [
            "packages/ui/src/button.css",
            "apps/web/src/Form.tsx",
            "apps/web/src/Form.stories.tsx",
          ],
        },
      ],
      ignoredFiles: [],
    });
  });

  const traceStyles = async (
    styles: Record<string, string>,
    changedFiles: string[],
    setup?: () => Promise<void>,
  ): Promise<Awaited<ReturnType<typeof findAffectedStories>>> => {
    await createRepo(viteRepoFiles);
    for (const [file, source] of Object.entries(styles)) {
      await mkdir(path.join(repoRoot, path.dirname(file)), { recursive: true });
      await writeFile(path.join(repoRoot, file), source);
    }
    await setup?.();
    const storybookDir = await writeBuild(
      { ...viteGraph, "./../../packages/ui/src/button.scss": ["./src/Form.tsx"] },
      viteEntries,
    );
    return findAffectedStories({ storybookDir, projectDir: webDir(), repoRoot, changedFiles });
  };

  it.each([
    ['@use "./tokens";', "packages/ui/src/_tokens.scss"],
    ['@use "./theme" as t;', "packages/ui/src/theme/_index.scss"],
    ['@import "./reset.css", "./fonts.css";', "packages/ui/src/fonts.css"],
    ["@import url(./reset.css) layer(base);", "packages/ui/src/reset.css"],
    [".title { composes: heading from './type.module.css'; }", "packages/ui/src/type.module.css"],
  ])("follows `%s` to the stories that load the importing stylesheet", async (source, file) => {
    const result = await traceStyles(
      {
        "packages/ui/src/button.scss": source,
        "packages/ui/src/_tokens.scss": "",
        "packages/ui/src/theme/_index.scss": "",
        "packages/ui/src/reset.css": "",
        "packages/ui/src/fonts.css": "",
        "packages/ui/src/type.module.css": "",
      },
      [file],
    );

    expect(result).toMatchObject({
      mode: "some",
      storyIds: ["form--default"],
      storyFiles: [
        {
          via: [
            file,
            "packages/ui/src/button.scss",
            "apps/web/src/Form.tsx",
            "apps/web/src/Form.stories.tsx",
          ],
        },
      ],
    });
  });

  it("follows imports of imports and ignores commented-out ones", async () => {
    const result = await traceStyles(
      {
        "packages/ui/src/button.scss": '// @use "./form";\n/* @use "./modal"; */\n@use "./tokens";',
        "packages/ui/src/_tokens.scss": '@forward "./colors";',
        "packages/ui/src/_colors.scss": "",
        "packages/ui/src/_form.scss": "",
        "packages/ui/src/_modal.scss": "",
      },
      ["packages/ui/src/_colors.scss", "packages/ui/src/_form.scss", "packages/ui/src/_modal.scss"],
    );

    expect(result).toMatchObject({
      mode: "some",
      storyIds: ["form--default"],
      ignoredFiles: ["packages/ui/src/_form.scss", "packages/ui/src/_modal.scss"],
    });
  });

  it("ignores imports of Sass modules and remote stylesheets", async () => {
    const result = await traceStyles(
      {
        "packages/ui/src/button.scss":
          '@use "sass:math";\n@import url("https://fonts.example.com/inter.css");',
      },
      ["packages/ui/src/form.css"],
    );

    expect(result).toMatchObject({ mode: "some", ignoredFiles: ["packages/ui/src/form.css"] });
  });

  it("captures everything when an untraced stylesheet could be loaded through an unresolved import", async () => {
    const result = await traceStyles(
      { "packages/ui/src/button.scss": '@use "design-tokens/colors";' },
      ["packages/ui/src/form.css"],
    );

    expect(result).toEqual({
      mode: "all",
      reason:
        'packages/ui/src/form.css is not traceable, and packages/ui/src/button.scss imports "design-tokens/colors", which could not be resolved',
      trigger: "packages/ui/src/form.css",
    });
  });

  it("follows imports into a workspace package through node_modules", async () => {
    const result = await traceStyles(
      {
        "packages/ui/src/button.scss": '@use "tokens/colors";',
        "packages/tokens/package.json": "",
        "packages/tokens/_colors.scss": "",
      },
      ["packages/tokens/_colors.scss"],
      async () => {
        await mkdir(path.join(repoRoot, "packages/ui/node_modules"), { recursive: true });
        await symlink(
          path.join(repoRoot, "packages/tokens"),
          path.join(repoRoot, "packages/ui/node_modules/tokens"),
        );
      },
    );

    expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
  });

  it("captures everything when a bundled package's manifest changes and its old version cannot be read", async () => {
    expect(await trace(["apps/web/package.json"])).toEqual({
      mode: "all",
      reason: "package manifest changed (apps/web/package.json)",
      trigger: "apps/web/package.json",
    });
  });

  it("ignores non-code files in packages the bundle does not use", async () => {
    const result = await trace(["apps/worker/Dockerfile", "apps/worker/package.json"]);

    expect(result).toMatchObject({ mode: "some", storyIds: [] });
  });

  it("ignores documentation and repository metadata", async () => {
    const result = await trace([
      "README.md",
      "packages/ui/CHANGELOG.md",
      ".changeset/brave-dogs.md",
      ".github/workflows/ci.yml",
    ]);

    expect(result).toMatchObject({ mode: "some", storyIds: [] });
  });

  it.each(["pnpm-lock.yaml", "package-lock.json", "yarn.lock", "bun.lock", "apps/web/bun.lockb"])(
    "captures everything when the lockfile %s changes and its old version cannot be read",
    async (lockfile) => {
      expect(await trace([lockfile])).toMatchObject({ mode: "all" });
    },
  );

  describe("with the lockfile at the base commit", () => {
    const yarnLock = (packages: Record<string, string>): string =>
      [
        "# yarn lockfile v1",
        ...Object.entries(packages).map(
          ([name, version]) =>
            `\n"${name}@^${version}":\n  version "${version}"\n  integrity sha512-${version}`,
        ),
      ].join("\n");

    const traceLockfile = async (
      file: string,
      before: string | undefined,
      after: string,
      graph: Graph = viteGraph,
    ) => {
      await createRepo(viteRepoFiles);
      await writeFile(path.join(repoRoot, file), after);
      const storybookDir = await writeBuild(graph, viteEntries);
      return findAffectedStories({
        storybookDir,
        projectDir: webDir(),
        repoRoot,
        changedFiles: [file],
        readBaseFile: async (requested) => (requested === file ? before : undefined),
      });
    };

    const base = { react: "18.3.1", electron: "30.0.1", "@types/node": "20.0.0" };

    it("ignores a change to packages the Storybook does not bundle", async () => {
      const result = await traceLockfile(
        "yarn.lock",
        yarnLock(base),
        yarnLock({ ...base, electron: "30.0.2", "@types/node": "20.1.0" }),
      );

      expect(result).toEqual({
        mode: "some",
        storyIds: [],
        storyFiles: [],
        ignoredFiles: ["yarn.lock"],
        unbundledDependencies: [{ lockfile: "yarn.lock", packages: ["@types/node", "electron"] }],
      });
    });

    it("captures everything when a bundled package changes", async () => {
      const result = await traceLockfile(
        "yarn.lock",
        yarnLock(base),
        yarnLock({ ...base, react: "18.3.2", electron: "30.0.2" }),
      );

      expect(result).toEqual({
        mode: "all",
        reason: "dependencies changed (yarn.lock: react)",
        trigger: "yarn.lock",
      });
    });

    it("captures everything when a package that builds the Storybook changes", async () => {
      const result = await traceLockfile(
        "yarn.lock",
        yarnLock({ ...base, vite: "6.0.0" }),
        yarnLock({ ...base, vite: "6.0.1" }),
      );

      expect(result).toEqual({
        mode: "all",
        reason: "dependencies changed (yarn.lock: vite)",
        trigger: "yarn.lock",
      });
    });

    it("captures everything when the lockfile cannot be parsed", async () => {
      const result = await traceLockfile("yarn.lock", yarnLock(base), "<<<<<<< HEAD\n");

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        "dependencies changed (yarn.lock) and could not be compared",
      );
    });

    it("captures everything when the lockfile format is not supported", async () => {
      const result = await traceLockfile("bun.lock", "{}", "{ }");

      expect(result).toEqual({
        mode: "all",
        reason: "dependencies changed (bun.lock)",
        trigger: "bun.lock",
      });
    });

    it("captures everything when the stats do not show which packages are bundled", async () => {
      const graph = Object.fromEntries(
        Object.entries(viteGraph).filter(([name]) => !name.includes("node_modules/")),
      );
      const result = await traceLockfile(
        "yarn.lock",
        yarnLock(base),
        yarnLock({ ...base, electron: "30.0.2" }),
        graph,
      );

      expect(result).toEqual({
        mode: "all",
        reason:
          "dependencies changed (yarn.lock) and preview-stats.json does not show which packages are bundled",
        trigger: "yarn.lock",
      });
    });
  });

  it("ignores a lockfile of a project the bundle does not use", async () => {
    const result = await trace(["examples/other/pnpm-lock.yaml"]);

    expect(result).toMatchObject({ mode: "some", storyIds: [] });
  });

  it.each(["apps/web/vite.config.ts", "packages/ui/tailwind.config.js", "tsconfig.base.json"])(
    "captures everything when build configuration %s changes",
    async (config) => {
      expect(await trace([config])).toMatchObject({ mode: "all" });
    },
  );

  it("ignores build configuration of a package the bundle does not use", async () => {
    const result = await trace(["apps/worker/vitest.config.ts"]);

    expect(result).toMatchObject({ mode: "some", storyIds: [] });
  });

  it("captures everything when a file matches externals", async () => {
    const result = await trace(["apps/web/public/logo.png"], { externals: ["apps/web/public/**"] });

    expect(result).toEqual({
      mode: "all",
      reason: 'apps/web/public/logo.png matches "externals"',
      trigger: "apps/web/public/logo.png",
    });
  });

  it("ignores a file matching untraced, even one that would otherwise capture everything", async () => {
    const result = await trace(["pnpm-lock.yaml"], { untraced: ["pnpm-lock.yaml"] });

    expect(result).toMatchObject({ mode: "some", storyIds: [], ignoredFiles: ["pnpm-lock.yaml"] });
  });

  it("names no file when the build itself makes every story count", async () => {
    await createRepo(viteRepoFiles);
    const storybookDir = await writeBuild(viteGraph, viteEntries, { stats: false });

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: ["apps/web/src/Form.tsx"],
    });

    expect(result).not.toHaveProperty("trigger");
  });

  it("captures everything when the build has no stats file", async () => {
    await createRepo(viteRepoFiles);
    const storybookDir = await writeBuild(viteGraph, viteEntries, { stats: false });

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: [],
    });

    expect(result).toEqual({
      mode: "all",
      reason: "preview-stats.json or index.json is missing; build Storybook with --stats-json",
    });
  });

  it("captures everything when the stats file is cut off", async () => {
    await createRepo(viteRepoFiles);
    const storybookDir = await writeBuild(viteGraph, viteEntries);
    await writeFile(path.join(storybookDir, "preview-stats.json"), '{"modules": [{"name": ');

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: [],
    });

    expect(result).toMatchObject({ mode: "all" });
    expect(result.mode === "all" && result.reason).toContain("could not parse preview-stats.json");
  });

  it("traces stats written by Webpack", async () => {
    await createRepo(viteRepoFiles);
    const { "./src/Form.stories.tsx": formStoryReasons, ...graph } = viteGraph;
    const storybookDir = await writeBuild(
      {
        ...graph,
        [STORIES_INDEX]: [null],
        "./src/Form.stories.tsx + 1 modules": formStoryReasons!,
      },
      viteEntries,
      { version: "5.101.0" },
    );

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: ["apps/web/src/Form.tsx"],
    });

    expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
  });

  describe.each([
    [
      "Webpack",
      "./src/ lazy ^\\.\\/.*$ include: (?:\\/src(?:\\/(?!\\.)(?:(?:(?!(?:^|\\/)\\.).)*?)\\/|\\/|$)(?!\\.)(?=.)[^/]*?\\.stories\\.tsx)$ chunkName: [request] namespace object",
      "5.101.0",
    ],
    [
      "Rspack",
      "./src|lazy|/^\\.\\/.*$/|include: /\\.stories\\.tsx$/|chunkName: [request]|namespace object",
      "1.5.0",
    ],
  ])("with %s scope hoisting", (_, context, version) => {
    const STORIES_ENTRY = "./storybook-stories.js";
    const graph: Graph = {
      [STORIES_ENTRY]: [null],
      [context]: [STORIES_ENTRY],
      "./src/Button.stories.tsx + 1 modules": [context],
      "./src/Button.stories.tsx": [context],
      "./src/Button.tsx": [context],
      "./src/Form.stories.tsx": [context],
      "./src/Form.tsx": ["./src/Form.stories.tsx"],
    };

    it("follows a module concatenated into a story file to that story file", async () => {
      await createRepo(viteRepoFiles);
      const storybookDir = await writeBuild(graph, viteEntries, {
        version,
        nested: {
          "./src/Button.stories.tsx + 1 modules": ["./src/Button.stories.tsx", "./src/Button.tsx"],
        },
      });

      const result = await findAffectedStories({
        storybookDir,
        projectDir: webDir(),
        repoRoot,
        changedFiles: ["apps/web/src/Button.tsx"],
      });

      expect(result).toMatchObject({
        mode: "some",
        storyIds: ["button--primary", "button--secondary"],
      });
    });

    it("captures everything for a module only the stories context loads", async () => {
      await createRepo(viteRepoFiles);
      const storybookDir = await writeBuild(graph, viteEntries, { version });

      const result = await findAffectedStories({
        storybookDir,
        projectDir: webDir(),
        repoRoot,
        changedFiles: ["apps/web/src/Button.tsx"],
      });

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        "is an entry of the Storybook preview",
      );
    });
  });

  it("captures everything when run from somewhere other than where Storybook was built", async () => {
    await createRepo(viteRepoFiles);
    const storybookDir = await writeBuild(viteGraph, viteEntries);

    const result = await findAffectedStories({
      storybookDir,
      projectDir: repoRoot,
      repoRoot,
      changedFiles: ["apps/web/src/Form.tsx"],
    });

    expect(result).toMatchObject({ mode: "all" });
  });

  it("captures everything when the stats file does not describe the indexed stories", async () => {
    await createRepo(viteRepoFiles);
    const withoutForm = Object.fromEntries(
      Object.entries(viteGraph).filter(([name]) => name !== "./src/Form.stories.tsx"),
    );
    const storybookDir = await writeBuild(withoutForm, viteEntries);

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: [],
    });

    expect(result).toMatchObject({ mode: "all" });
  });

  it("follows stories that import other stories", async () => {
    await createRepo([...viteRepoFiles, "apps/web/src/Page.stories.tsx"]);
    const storybookDir = await writeBuild(
      {
        ...viteGraph,
        "./src/Button.stories.tsx": [STORIES_INDEX, "./src/Page.stories.tsx"],
        "./src/Page.stories.tsx": [STORIES_INDEX],
      },
      [...viteEntries, { id: "page--default", importPath: "./src/Page.stories.tsx" }],
    );

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: ["apps/web/src/Button.stories.tsx"],
    });

    expect(result).toMatchObject({
      mode: "some",
      storyIds: ["button--primary", "button--secondary", "page--default"],
    });
  });

  it("ends at docs pages without capturing them", async () => {
    await createRepo([...viteRepoFiles, "apps/web/src/Intro.mdx", "apps/web/src/Logo.tsx"]);
    const storybookDir = await writeBuild(
      {
        ...viteGraph,
        "./src/Intro.mdx": [STORIES_INDEX],
        "./src/Logo.tsx": ["./src/Intro.mdx"],
      },
      [...viteEntries, { id: "intro--docs", importPath: "./src/Intro.mdx", type: "docs" }],
    );

    const result = await findAffectedStories({
      storybookDir,
      projectDir: webDir(),
      repoRoot,
      changedFiles: ["apps/web/src/Logo.tsx"],
    });

    expect(result).toMatchObject({ mode: "some", storyIds: [], storyFiles: [] });
  });

  describe("files outside the module graph", () => {
    const traceFiles = async (
      changedFiles: string[],
      {
        files = {},
        remove = [],
        graph = viteGraph,
        version,
        ...options
      }: Partial<AffectedStoriesInput> & {
        files?: Record<string, string>;
        remove?: string[];
        graph?: Graph;
        version?: string;
      } = {},
    ) => {
      await createRepo(viteRepoFiles);
      for (const [file, source] of Object.entries(files)) {
        await mkdir(path.join(repoRoot, path.dirname(file)), { recursive: true });
        await writeFile(path.join(repoRoot, file), source);
      }
      for (const file of remove) {
        await rm(path.join(repoRoot, file));
      }
      const storybookDir = await writeBuild(graph, viteEntries, { version });
      return findAffectedStories({
        storybookDir,
        projectDir: webDir(),
        repoRoot,
        changedFiles,
        ...options,
      });
    };

    const MAIN = "apps/web/.storybook/main.ts";

    it.each([
      "packages/ui/project.json",
      "packages/ui/src/tokens.json",
      "apps/web/src/Guide.mdx",
      "apps/web/Dockerfile",
      "packages/ui/src/__fixtures__/user.json",
    ])("ignores %s, which no story or the preview imports", async (file) => {
      const result = await traceFiles([file], { staticDirs: [] });

      expect(result).toEqual({
        mode: "some",
        storyIds: [],
        storyFiles: [],
        ignoredFiles: [file],
        unbundledDependencies: [],
      });
    });

    it("still follows a file in the graph, whatever its extension", async () => {
      const result = await traceFiles(["packages/ui/src/tokens.json"], {
        staticDirs: [],
        graph: { ...viteGraph, "./../../packages/ui/src/tokens.json": ["./src/Form.tsx"] },
      });

      expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
    });

    it("captures everything when a file in a static folder changes", async () => {
      const result = await traceFiles(["apps/web/public/logo.png"], {
        staticDirs: ["apps/web/public/"],
      });

      expect(result).toEqual({
        mode: "all",
        reason: "apps/web/public/logo.png is in the Storybook static folder apps/web/public",
        trigger: "apps/web/public/logo.png",
      });
    });

    it("captures everything for a file in a static folder even when the graph imports it", async () => {
      const result = await traceFiles(["apps/web/public/logo.svg"], {
        staticDirs: ["apps/web/public"],
        graph: { ...viteGraph, "./public/logo.svg": ["./src/Form.tsx"] },
      });

      expect(result).toMatchObject({ mode: "all" });
    });

    it.each([
      [`export default { staticDirs: ["../public"] };`, "apps/web/public/logo.png"],
      [`export default { staticDirs: ['../public', "../../../assets"] };`, "assets/font.woff2"],
      [
        `export default {\n  staticDirs: [\n    { from: "../static", to: "/assets" }, // images\n  ],\n};`,
        "apps/web/static/hero.jpg",
      ],
      [
        `export default { staticDirs: [{ to: "/a", from: \`../static\` }] };`,
        "apps/web/static/a.png",
      ],
    ])("reads the static folders from `%s`", async (main, file) => {
      const result = await traceFiles([file], { files: { [MAIN]: main } });

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        `${file} is in the Storybook static folder`,
      );
    });

    it("ignores files outside the graph when the main config sets no static folders", async () => {
      const result = await traceFiles(["packages/ui/src/tokens.json"], {
        files: { [MAIN]: `export default { stories: ["../src/**/*.stories.tsx"] };` },
      });

      expect(result).toMatchObject({ mode: "some", ignoredFiles: ["packages/ui/src/tokens.json"] });
    });

    it.each([
      `export default { staticDirs: [path.join(__dirname, "../public")] };`,
      `const dirs = ["../public"];\nexport default { staticDirs: dirs };`,
      `export default { staticDirs: [...shared.staticDirs, "../public"] };`,
      `export default { staticDirs: async (dirs) => [...dirs, "../public"] };`,
    ])("captures everything for files outside the graph when `%s` cannot be read", async (main) => {
      const result = await traceFiles(["packages/ui/src/tokens.json"], { files: { [MAIN]: main } });

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        '"staticDirs" in apps/web/.storybook/main.ts is not a list of plain strings',
      );
    });

    describe("Vite's public folder", () => {
      const NO_STATIC_DIRS = `export default { stories: ["../src/**/*.stories.tsx"] };`;

      it("captures everything when a file in the project's public folder changes", async () => {
        const result = await traceFiles(["apps/web/public/logo.png"], {
          files: { [MAIN]: NO_STATIC_DIRS },
        });

        expect(result).toEqual({
          mode: "all",
          reason: "apps/web/public/logo.png is in the Storybook static folder apps/web/public",
          trigger: "apps/web/public/logo.png",
        });
      });

      it("captures everything when a file in the public folder was deleted", async () => {
        const result = await traceFiles(["apps/web/public/old.png"], {
          files: { [MAIN]: NO_STATIC_DIRS },
        });

        expect(result).toMatchObject({ mode: "all" });
      });

      it.each([
        [`export default defineConfig({ publicDir: "assets" });`, "apps/web/assets/logo.png"],
        [
          `export default defineConfig({\n  publicDir: '../../shared/public',\n});`,
          "shared/public/a.svg",
        ],
      ])("reads the public folder from `%s`", async (viteConfig, file) => {
        const result = await traceFiles([file, "apps/web/public/logo.png"], {
          files: { [MAIN]: NO_STATIC_DIRS, "apps/web/vite.config.ts": viteConfig },
        });

        expect(result).toMatchObject({ mode: "all" });
        expect(result.mode === "all" && result.reason).toContain(
          `${file} is in the Storybook static folder`,
        );
      });

      it.each([`export default { publicDir: false };`, `export default { publicDir: "" };`])(
        "ignores the public folder when `%s` turns it off",
        async (viteConfig) => {
          const result = await traceFiles(["apps/web/public/logo.png"], {
            files: { [MAIN]: NO_STATIC_DIRS, "apps/web/vite.config.ts": viteConfig },
          });

          expect(result).toMatchObject({
            mode: "some",
            ignoredFiles: ["apps/web/public/logo.png"],
          });
        },
      );

      it.each([
        [
          { "apps/web/vite.config.ts": `export default { publicDir: path.resolve("static") };` },
          '"publicDir" in apps/web/vite.config.ts is not a plain string or false',
        ],
        [
          {
            [MAIN]: `export default { core: { builder: { options: { viteConfigPath: "../vite.sb.ts" } } } };`,
          },
          'apps/web/.storybook/main.ts sets "viteConfigPath", so Vite\'s public folder is unknown',
        ],
      ])(
        "captures everything for files outside the graph when the public folder is unknown",
        async (files, reason) => {
          const result = await traceFiles(["packages/ui/src/tokens.json"], {
            files: { [MAIN]: NO_STATIC_DIRS, ...files },
          });

          expect(result).toMatchObject({ mode: "all" });
          expect(result.mode === "all" && result.reason).toContain(reason);
        },
      );

      it("leaves the public folder alone for Webpack and Rspack builds", async () => {
        const result = await traceFiles(["apps/web/public/logo.png"], {
          files: { [MAIN]: NO_STATIC_DIRS },
          version: "5.98.0",
        });

        expect(result).toMatchObject({ mode: "some", ignoredFiles: ["apps/web/public/logo.png"] });
      });
    });

    it("captures everything for files outside the graph in an Angular Storybook", async () => {
      const result = await traceFiles(["packages/ui/src/tokens.json"], {
        files: { [MAIN]: `export default { framework: "@storybook/angular", staticDirs: [] };` },
      });

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        "uses Angular, which also serves the assets in angular.json",
      );
    });

    it("uses the configured static folders over the main config", async () => {
      const result = await traceFiles(["apps/web/public/logo.png"], {
        files: { [MAIN]: `export default { staticDirs: ["../public"] };` },
        staticDirs: ["apps/web/static"],
      });

      expect(result).toMatchObject({ mode: "some", ignoredFiles: ["apps/web/public/logo.png"] });
    });

    it.each([
      ".env",
      "apps/web/.env.production",
      "apps/web/.babelrc",
      "apps/web/babel.config.json",
      "apps/web/postcss.config.js",
      "packages/ui/.postcssrc.json",
      ".browserslistrc",
      "packages/ui/tailwind.config.ts",
      "apps/web/.swcrc",
      ".npmrc",
      "pnpm-workspace.yaml",
    ])("captures everything when the build input %s changes", async (file) => {
      const result = await traceFiles([file], { staticDirs: [] });

      expect(result).toEqual({
        mode: "all",
        reason: `build configuration changed (${file})`,
        trigger: file,
      });
    });

    it("ignores build inputs of a package the bundle does not use", async () => {
      const result = await traceFiles(["apps/worker/.env", "apps/worker/.babelrc"], {
        staticDirs: [],
      });

      expect(result).toMatchObject({ mode: "some", storyIds: [] });
    });

    it("captures everything when a stylesheet outside the graph could load through an unresolved import", async () => {
      const result = await traceFiles(["packages/ui/src/form.css"], {
        staticDirs: [],
        files: { "packages/ui/src/button.scss": '@use "design-tokens/colors";' },
        graph: { ...viteGraph, "./../../packages/ui/src/button.scss": ["./src/Form.tsx"] },
      });

      expect(result).toMatchObject({ mode: "all" });
    });

    describe("package manifests", () => {
      const manifest = (fields: Record<string, unknown>): string =>
        JSON.stringify({ name: "@acme/ui", version: "1.0.0", ...fields }, null, 2);
      const base = {
        scripts: { build: "tsc" },
        exports: { ".": "./src/index.ts" },
        dependencies: { clsx: "^2.0.0" },
      };

      const traceManifest = (file: string, before: string | undefined, after: string | undefined) =>
        traceFiles([file], {
          staticDirs: [],
          files: after === undefined ? {} : { [file]: after },
          remove: after === undefined ? [file] : [],
          readBaseFile: async (requested) => (requested === file ? before : undefined),
        });

      it.each([
        ["scripts", { scripts: { build: "tsc -b", lint: "oxlint" } }],
        ["version", { version: "1.1.0" }],
        ["devDependencies", { devDependencies: { vitest: "^5.0.0" } }],
        ["a tool's settings", { nx: { tags: ["scope:ui"] } }],
      ])("ignores a change to %s", async (_, change) => {
        const result = await traceManifest(
          "packages/ui/package.json",
          manifest(base),
          manifest({ ...base, ...change }),
        );

        expect(result).toMatchObject({ mode: "some", ignoredFiles: ["packages/ui/package.json"] });
      });

      it.each([
        ["exports", { exports: { ".": "./dist/index.js" } }],
        ["sideEffects", { sideEffects: ["*.css"] }],
        ["dependencies", { dependencies: { clsx: "^2.1.0" } }],
        ["type", { type: "module" }],
        ["browserslist", { browserslist: ["defaults"] }],
        ["jsnext:main", { "jsnext:main": "./src/index.js" }],
        ["style", { style: "./dist/styles.css" }],
      ])("captures everything when %s changes", async (field, change) => {
        const result = await traceManifest(
          "packages/ui/package.json",
          manifest(base),
          manifest({ ...base, ...change }),
        );

        expect(result).toEqual({
          mode: "all",
          reason: `package manifest changed (packages/ui/package.json: ${field})`,
          trigger: "packages/ui/package.json",
        });
      });

      it("captures everything when the order of export conditions changes", async () => {
        const result = await traceManifest(
          "package.json",
          manifest({ exports: { import: "./a.mjs", default: "./a.js" } }),
          manifest({ exports: { default: "./a.js", import: "./a.mjs" } }),
        );

        expect(result).toMatchObject({ mode: "all" });
      });

      it("captures everything when the root manifest's workspaces change", async () => {
        const result = await traceManifest(
          "package.json",
          manifest({ workspaces: ["packages/*"] }),
          manifest({ workspaces: ["packages/*", "apps/*"] }),
        );

        expect(result).toEqual({
          mode: "all",
          reason: "package manifest changed (package.json: workspaces)",
          trigger: "package.json",
        });
      });

      it.each([
        ["it has no old version", undefined, manifest(base), "and was added"],
        ["it was deleted", manifest(base), undefined, "and was deleted"],
        ["it is not valid JSON", manifest(base), "{ <<<<<<< HEAD", "and could not be compared"],
        ["it is not a JSON object", manifest(base), "[]", "and could not be compared"],
      ])("captures everything when %s", async (_, before, after, reason) => {
        const result = await traceManifest("apps/web/package.json", before, after);

        expect(result).toMatchObject({ mode: "all" });
        expect(result.mode === "all" && result.reason).toContain(
          `package manifest changed (apps/web/package.json) ${reason}`,
        );
      });

      it("ignores the manifest of a package the bundle does not use", async () => {
        const result = await traceManifest("apps/worker/package.json", undefined, "{}");

        expect(result).toMatchObject({ mode: "some", storyIds: [] });
      });
    });

    describe("assets Vite leaves out of the stats", () => {
      const withButtonCss: Graph = {
        ...viteGraph,
        "./src/button.css": ["./src/Form.tsx"],
      };

      it("follows a stylesheet's url() to the stories that load the stylesheet", async () => {
        const result = await traceFiles(["apps/web/src/bg.png"], {
          staticDirs: [],
          graph: withButtonCss,
          files: {
            "apps/web/src/button.css": `.a { background: url("./bg.png"); }\n.b { background: url(data:image/png;base64,AA==), url(/static.png), url(https://example.com/x.png); }`,
            "apps/web/src/bg.png": "",
          },
        });

        expect(result).toMatchObject({
          mode: "some",
          storyIds: ["form--default"],
          storyFiles: [
            {
              via: [
                "apps/web/src/bg.png",
                "apps/web/src/button.css",
                "apps/web/src/Form.tsx",
                "apps/web/src/Form.stories.tsx",
              ],
            },
          ],
        });
      });

      it("follows a url() with a path from the Vite root", async () => {
        const result = await traceFiles(["apps/web/src/bg.png"], {
          staticDirs: [],
          graph: withButtonCss,
          files: {
            "apps/web/src/button.css": `.a { background: url(/src/bg.png?v=2); }`,
            "apps/web/src/bg.png": "",
          },
        });

        expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
      });

      it("follows new URL(…, import.meta.url) to the stories that load the module", async () => {
        const result = await traceFiles(["apps/web/src/icon.png"], {
          staticDirs: [],
          files: {
            "apps/web/src/Form.tsx": `const icon = new URL(\n  "./icon.png",\n  import.meta.url,\n).href;`,
            "apps/web/src/icon.png": "",
          },
        });

        expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
      });

      it.each([
        ["apps/web/src/button.css", ".a { background: url($image); }", withButtonCss],
        ["apps/web/src/button.css", ".a { background: url(@/assets/bg.png); }", withButtonCss],
        ["apps/web/src/button.css", ".a { background: url(./deleted.png); }", withButtonCss],
        [
          "apps/web/src/Form.tsx",
          "const icon = new URL(`./icons/${name}.png`, import.meta.url);",
          viteGraph,
        ],
        ["apps/web/src/Form.tsx", "const icon = new URL(name, import.meta.url);", viteGraph],
      ])(
        "captures everything for an asset outside the graph when %s has `%s`",
        async (file, source, graph) => {
          const result = await traceFiles(["apps/web/src/icons/star.png"], {
            staticDirs: [],
            graph,
            files: { [file]: source },
          });

          expect(result).toMatchObject({ mode: "all" });
          expect(result.mode === "all" && result.reason).toContain(
            `apps/web/src/icons/star.png is not traceable, and ${file} references`,
          );
        },
      );

      it("does not look for url() references in Webpack stats, which list them", async () => {
        const result = await traceFiles(["apps/web/src/icons/star.png"], {
          staticDirs: [],
          version: "5.101.0",
          graph: { ...withButtonCss, [STORIES_INDEX]: [null] },
          files: { "apps/web/src/button.css": ".a { background: url($image); }" },
        });

        expect(result).toMatchObject({
          mode: "some",
          ignoredFiles: ["apps/web/src/icons/star.png"],
        });
      });
    });
  });

  describe("changes that compile to the same code", () => {
    const FORM =
      "interface Props { title: string }\nexport const Form = ({ title }: Props) => <form>{title}</form>;\n";

    const traceSources = async (
      sources: Record<string, { before?: string; after?: string }>,
      graph: Graph = viteGraph,
    ) => {
      await createRepo(viteRepoFiles);
      for (const [file, { after }] of Object.entries(sources)) {
        if (after === undefined) {
          await rm(path.join(repoRoot, file), { force: true });
        } else {
          await writeFile(path.join(repoRoot, file), after);
        }
      }
      const storybookDir = await writeBuild(graph, viteEntries);
      return findAffectedStories({
        storybookDir,
        projectDir: webDir(),
        repoRoot,
        changedFiles: Object.keys(sources),
        readBaseFile: async (file) => sources[file]?.before,
      });
    };

    it("leaves out a module whose change only touches types, comments or formatting", async () => {
      const result = await traceSources({
        "apps/web/src/Form.tsx": {
          before: FORM,
          after: `// The sign-up form.\n${FORM.replace("title: string", "title: string; id?: string")}`,
        },
      });

      expect(result).toEqual({
        mode: "some",
        storyIds: [],
        storyFiles: [],
        ignoredFiles: ["apps/web/src/Form.tsx"],
        unbundledDependencies: [],
        unchangedOutput: { files: ["apps/web/src/Form.tsx"], durationMs: expect.any(Number) },
      });
    });

    it("no longer captures everything for a type-only change in a module the preview loads", async () => {
      const result = await traceSources(
        {
          "apps/web/src/globals.css": { before: ".a{}", after: ".a{}" },
          "apps/web/src/theme.ts": {
            before: "export const theme: Record<string, string> = { color: 'red' };",
            after: "export const theme: { color: string } = { color: 'red' };",
          },
        },
        { ...viteGraph, "./src/theme.ts": ["./.storybook/preview.tsx"] },
      );

      // The stylesheet can't be compared, so it is still traced up to the preview.
      expect(result).toMatchObject({
        mode: "all",
        reason: "apps/web/src/globals.css is loaded by apps/web/.storybook/preview.tsx",
        unchangedOutput: { files: ["apps/web/src/theme.ts"] },
      });
    });

    it.each([
      ["a changed literal", FORM, FORM.replace("<form>", '<form className="wide">')],
      ["a new file", undefined, FORM],
      ["a deleted file", FORM, undefined],
      ["a file that fails to compile", FORM, `${FORM}export const = ;`],
    ])("still traces %s", async (_, before, after) => {
      const result = await traceSources({ "apps/web/src/Form.tsx": { before, after } });

      expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
      expect(result).not.toHaveProperty("unchangedOutput");
    });

    it("traces every change when the old version can't be read", async () => {
      await createRepo(viteRepoFiles);
      await writeFile(path.join(repoRoot, "apps/web/src/Form.tsx"), FORM);
      const storybookDir = await writeBuild(viteGraph, viteEntries);

      const result = await findAffectedStories({
        storybookDir,
        projectDir: webDir(),
        repoRoot,
        changedFiles: ["apps/web/src/Form.tsx"],
      });

      expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
    });
  });

  describe("tsconfig path aliases", () => {
    const tsconfig = (paths: Record<string, string[]>, options: Record<string, unknown> = {}) =>
      `{
  // Shared settings for every package.
  "compilerOptions": {
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": ${JSON.stringify(paths)},
    ...${JSON.stringify(options).slice(1, -1) || '"strict": true'}
  },
}`.replace("...", "");

    const BASE = { "@acme/ui/*": ["packages/ui/src/*"], "@acme/web/*": ["apps/web/src/*"] };

    const traceTsconfig = async (
      file: string,
      before: string | undefined,
      after: string | undefined,
      files: Record<string, string> = {},
    ) => {
      await createRepo(viteRepoFiles);
      for (const [name, source] of Object.entries({
        ...files,
        ...(after === undefined ? {} : { [file]: after }),
      })) {
        await mkdir(path.join(repoRoot, path.dirname(name)), { recursive: true });
        await writeFile(path.join(repoRoot, name), source);
      }
      const storybookDir = await writeBuild(viteGraph, viteEntries);
      return findAffectedStories({
        storybookDir,
        projectDir: webDir(),
        repoRoot,
        changedFiles: [file],
        readBaseFile: async (requested) => (requested === file ? before : undefined),
      });
    };

    const UNUSED = { "@acme/charts/*": ["packages/charts/src/*"] };

    it.each([
      ["adds an alias the graph doesn't use", BASE, { ...BASE, ...UNUSED }],
      ["removes an alias the graph doesn't use", { ...BASE, ...UNUSED }, BASE],
      [
        "changes an alias between targets the graph doesn't use",
        { ...BASE, ...UNUSED },
        { ...BASE, "@acme/charts/*": ["packages/charts/lib/*"] },
      ],
    ])("ignores a tsconfig change that %s", async (_, before, after) => {
      const result = await traceTsconfig("tsconfig.base.json", tsconfig(before), tsconfig(after));

      expect(result).toMatchObject({
        mode: "some",
        storyIds: [],
        ignoredFiles: ["tsconfig.base.json"],
      });
    });

    it("ignores a tsconfig change to only comments and formatting", async () => {
      const result = await traceTsconfig(
        "tsconfig.base.json",
        tsconfig(BASE),
        `/* reformatted */ ${JSON.stringify(JSON.parse(JSON.stringify({ compilerOptions: { strict: true, paths: BASE, baseUrl: ".", jsx: "react-jsx" } })))}`,
      );

      expect(result).toMatchObject({ mode: "some", ignoredFiles: ["tsconfig.base.json"] });
    });

    it.each([
      [
        "changes an alias to a module in the graph",
        { ...BASE, "@acme/ui/*": ["packages/ui/lib/*"] },
        'alias "@acme/ui/*" points to packages/ui/src/utils.ts, which the Storybook bundles',
      ],
      [
        "adds an alias to a module in the graph",
        { ...BASE, "@utils": ["packages/ui/src/utils"] },
        'alias "@utils" points to packages/ui/src/utils.ts, which the Storybook bundles',
      ],
      [
        "removes an alias to a module in the graph",
        { "@acme/ui/*": ["packages/ui/src/*"] },
        'alias "@acme/web/*" points to apps/web/src/Button.stories.tsx, which the Storybook bundles',
      ],
      [
        "adds an alias more specific than one the graph uses",
        { ...BASE, "@acme/ui/components/*": ["packages/legacy/*"] },
        'alias "@acme/ui/components/*" overlaps alias "@acme/ui/*"',
      ],
      [
        "adds an exact alias that a wildcard alias also matches",
        { ...BASE, "@acme/web/theme": ["packages/theme/index.ts"] },
        'alias "@acme/web/theme" overlaps alias "@acme/web/*"',
      ],
      [
        "adds an alias that could replace a bundled package",
        { ...BASE, clsx: ["vendor/clsx.ts"] },
        'alias "clsx" could match the bundled package clsx',
      ],
    ])("captures everything when a tsconfig change %s", async (_, paths, reason) => {
      const result = await traceTsconfig("tsconfig.base.json", tsconfig(BASE), tsconfig(paths));

      expect(result).toEqual({
        mode: "all",
        reason: `build configuration changed (tsconfig.base.json: ${reason})`,
        trigger: "tsconfig.base.json",
      });
    });

    it("captures everything when an alias that overlapped another is removed", async () => {
      const legacy = { ...BASE, "@acme/ui/components/*": ["packages/legacy/*"] };

      const result = await traceTsconfig("tsconfig.base.json", tsconfig(legacy), tsconfig(BASE));

      expect(result).toEqual({
        mode: "all",
        reason:
          'build configuration changed (tsconfig.base.json: alias "@acme/ui/components/*" overlaps alias "@acme/ui/*")',
          trigger: "tsconfig.base.json",
      });
    });

    it("captures everything when an alias could replace a bundled workspace package", async () => {
      const result = await traceTsconfig(
        "tsconfig.base.json",
        tsconfig(BASE),
        tsconfig({ ...BASE, "@acme/tokens/*": ["packages/tokens-v2/*"] }),
        { "packages/ui/package.json": '{ "name": "@acme/tokens" }' },
      );

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        "could match the bundled package @acme/tokens",
      );
    });

    it.each([
      ["compilerOptions.jsx", tsconfig(BASE, { jsx: "preserve" })],
      ["baseUrl", tsconfig(BASE).replace('"baseUrl": "."', '"baseUrl": "./src"')],
      ["extends", `{ "extends": "./tsconfig.strict.json", ${tsconfig(BASE).slice(1)}`],
      ["include", `{ "include": ["src"], ${tsconfig(BASE).slice(1)}`],
    ])("captures everything when %s changes", async (_, after) => {
      const result = await traceTsconfig("tsconfig.base.json", tsconfig(BASE), after);

      expect(result).toEqual({
        mode: "all",
        reason: "build configuration changed (tsconfig.base.json)",
        trigger: "tsconfig.base.json",
      });
    });

    it.each([
      ["it is not valid JSONC", "{ compilerOptions: <<<<<<< HEAD", "and could not be compared"],
      [
        "paths is not a map of lists",
        '{ "compilerOptions": { "paths": { "a": "b" } } }',
        "and could not be compared",
      ],
    ])("captures everything when %s", async (_, after, reason) => {
      const result = await traceTsconfig("tsconfig.base.json", tsconfig(BASE), after);

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        `build configuration changed (tsconfig.base.json ${reason}`,
      );
    });

    it.each([
      ["added", undefined, tsconfig(BASE)],
      ["deleted", tsconfig(BASE), undefined],
    ])("captures everything when a tsconfig is %s", async (change, before, after) => {
      const result = await traceTsconfig("apps/web/tsconfig.json", before, after);

      expect(result).toEqual({
        mode: "all",
        reason: `build configuration changed (apps/web/tsconfig.json and was ${change})`,
        trigger: "apps/web/tsconfig.json",
      });
    });

    it("resolves aliases from the baseUrl of the config it extends", async () => {
      const app = (paths: Record<string, string[]>) =>
        JSON.stringify({ extends: "../../tsconfig.base", compilerOptions: { paths } });
      const files = { "tsconfig.base.json": '{ "compilerOptions": { "baseUrl": "." } }' };

      const unused = await traceTsconfig(
        "apps/web/tsconfig.json",
        app({}),
        app({ "@charts/*": ["packages/charts/*"] }),
        files,
      );
      const used = await traceTsconfig(
        "apps/web/tsconfig.json",
        app({}),
        app({ "@ui/*": ["packages/ui/src/*"] }),
        files,
      );

      expect(unused).toMatchObject({ mode: "some", ignoredFiles: ["apps/web/tsconfig.json"] });
      expect(used).toMatchObject({ mode: "all" });
    });

    it("resolves aliases from the baseUrl of a config in a package", async () => {
      const app = (paths: Record<string, string[]>) =>
        JSON.stringify({ extends: "@acme/tsconfig/base.json", compilerOptions: { paths } });
      const files = {
        "package.json": "{}",
        "apps/web/package.json": "{}",
        "node_modules/@acme/tsconfig/package.json": '{ "name": "@acme/tsconfig" }',
        "node_modules/@acme/tsconfig/base.json": '{ "compilerOptions": { "baseUrl": "../../.." } }',
      };

      const result = await traceTsconfig(
        "apps/web/tsconfig.json",
        app({}),
        app({ "@ui/*": ["packages/ui/src/*"] }),
        files,
      );

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        "points to packages/ui/src/utils.ts",
      );
    });

    it("captures everything when aliases change and the extended config can't be read", async () => {
      const app = (paths: Record<string, string[]>) =>
        JSON.stringify({ extends: "@acme/missing/base.json", compilerOptions: { paths } });

      const result = await traceTsconfig(
        "apps/web/tsconfig.json",
        app({}),
        app({ "@charts/*": ["packages/charts/*"] }),
      );

      expect(result).toEqual({
        mode: "all",
        reason:
          "build configuration changed (apps/web/tsconfig.json, and the directory its paths resolve from is unknown)",
          trigger: "apps/web/tsconfig.json",
      });
    });
  });

  describe("story files the index leaves out", () => {
    const MAIN = `export default { stories: ["../src/**/*.stories.@(ts|tsx)"] };`;

    const traceHidden = async (
      graph: Graph,
      changedFiles: string[],
      main: string | null = MAIN,
    ) => {
      await createRepo([
        ...viteRepoFiles,
        "apps/web/src/Hidden.stories.tsx",
        "apps/web/src/Chart.tsx",
      ]);
      if (main !== null) {
        await writeFile(path.join(repoRoot, "apps/web/.storybook/main.ts"), main);
      }
      const storybookDir = await writeBuild({ ...viteGraph, ...graph }, viteEntries);
      return findAffectedStories({ storybookDir, projectDir: webDir(), repoRoot, changedFiles });
    };

    const hidden: Graph = {
      "./src/Hidden.stories.tsx": [STORIES_INDEX],
      "./src/Chart.tsx": ["./src/Hidden.stories.tsx"],
    };

    it("ends at a story file the index leaves out, without capturing anything", async () => {
      const result = await traceHidden(hidden, ["apps/web/src/Chart.tsx"]);

      expect(result).toEqual({
        mode: "some",
        storyIds: [],
        storyFiles: [],
        ignoredFiles: [],
        unbundledDependencies: [],
      });
    });

    it("picks only the indexed stories of a module both kinds of story file import", async () => {
      const result = await traceHidden(
        { ...hidden, "./src/Form.tsx": ["./src/Form.stories.tsx", "./src/Hidden.stories.tsx"] },
        ["apps/web/src/Form.tsx"],
      );

      expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
    });

    it("follows an unindexed story file that an indexed one imports", async () => {
      const result = await traceHidden(
        { ...hidden, "./src/Hidden.stories.tsx": [STORIES_INDEX, "./src/Form.stories.tsx"] },
        ["apps/web/src/Chart.tsx"],
      );

      expect(result).toMatchObject({ mode: "some", storyIds: ["form--default"] });
    });

    it.each([
      ["there is no main config", null],
      ["its stories can't be read", "export default { stories: getStories() };"],
      [
        "it doesn't match the stories globs",
        'export default { stories: ["../src/**/*.story.tsx"] };',
      ],
    ])("captures everything when %s", async (_, main) => {
      const result = await traceHidden(hidden, ["apps/web/src/Chart.tsx"], main);

      expect(result).toMatchObject({ mode: "all" });
      expect(result.mode === "all" && result.reason).toContain(
        "apps/web/src/Chart.tsx <- apps/web/src/Hidden.stories.tsx <- ",
      );
    });
  });
});
