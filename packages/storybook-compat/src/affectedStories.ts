import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { canCompareOutput, compilesToSameOutput } from "./compiledOutput";
import { diffLockfile, isSupportedLockfile } from "./lockfile";
import { readModuleGraph, STATS_FILENAME } from "./moduleGraph";
import { diffBundlingFields } from "./packageManifest";
import { readStaticDirs } from "./staticDirs";
import { readStoryGlobs } from "./storyGlobs";
import { addStyleImports, STYLE_FILE } from "./styleImports";
import { classifyTsconfigChange } from "./tsconfigPaths";
import { addViteAssetReferences } from "./viteAssets";

type IndexEntry = { id: string; importPath: string; type?: string };

export type AffectedStoriesInput = {
  storybookDir: string;
  /** Where `storybook build` ran; the stats' paths are relative to it. */
  projectDir: string;
  repoRoot: string;
  changedFiles: string[];
  externals?: string[];
  untraced?: string[];
  /**
   * Storybook's static folders, relative to the repository. Omit to read them from the
   * Storybook main config.
   */
  staticDirs?: string[];
  readBaseFile?: (file: string) => Promise<string | undefined>;
};

export type UnbundledDependencies = {
  lockfile: string;
  packages: string[];
};

export type AffectedStoryFile = {
  file: string;
  storyIds: string[];
  via: string[];
};

/** Changed modules left untraced because they compile to the same code as before. */
export type UnchangedOutput = { files: string[]; durationMs: number };

export type AffectedStories =
  /** `trigger` is the changed file that made every story count, when one did. */
  | { mode: "all"; reason: string; trigger?: string; unchangedOutput?: UnchangedOutput }
  | {
      mode: "some";
      unchangedOutput?: UnchangedOutput;
      storyIds: string[];
      storyFiles: AffectedStoryFile[];
      ignoredFiles: string[];
      unbundledDependencies: UnbundledDependencies[];
    };

const CODE_FILE = /\.[cm]?[jt]sx?$/;
const LOCKFILE =
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/;
const CONFIG_FILE = /(^|\/)([^/]+\.config\.[cm]?[jt]s|tsconfig[^/]*\.json)$/;
const TSCONFIG = /(^|\/)tsconfig[^/]*\.json$/;
const NON_RENDERING = /\.md$|(^|\/)\.(github|changeset)\//;
// Files outside the module graph that still change what the bundler builds.
const BUILD_INPUT =
  /(^|\/)(\.env(\.[^/]*)?|\.babelrc[^/]*|babel\.config\.[^/]+|postcss\.config\.[^/]+|\.postcssrc[^/]*|\.browserslistrc|browserslist|tailwind\.config\.[^/]+|\.swcrc|jsconfig[^/]*\.json|\.npmrc|\.yarnrc(\.yml)?|\.pnpmfile\.cjs|pnpm-workspace\.yaml)$/;
const PACKAGE_MANIFEST = /(^|\/)package\.json$/;
// Packages that change the build's output without being in it.
const BUILD_TOOL =
  /^(.*storybook.*|vite|@vitejs\/.+|vite-plugin-.+|rollup|@rollup\/.+|rolldown|@rolldown\/.+|webpack(-.+)?|.+-loader|@rspack\/.+|@rsbuild\/.+|@swc\/.+|esbuild|@esbuild\/.+|@babel\/.+|babel-.+|postcss(-.+)?|autoprefixer|tailwindcss|@tailwindcss\/.+|sass(-embedded)?|less|lightningcss(-.+)?)$/;
const MAX_LISTED_PACKAGES = 5;

const readJson = async <T>(file: string): Promise<T | undefined> => {
  try {
    return JSON.parse(await readFile(file, "utf-8")) as T;
  } catch {
    return undefined;
  }
};

export const findAffectedStories = async ({
  storybookDir,
  projectDir,
  repoRoot,
  changedFiles,
  externals = [],
  untraced = [],
  staticDirs: configuredStaticDirs,
  readBaseFile,
}: AffectedStoriesInput): Promise<AffectedStories> => {
  let unchangedOutput: UnchangedOutput | undefined;
  const all = (reason: string, trigger?: string): AffectedStories => ({
    mode: "all",
    reason,
    ...(trigger !== undefined && { trigger }),
    ...(unchangedOutput && { unchangedOutput }),
  });

  const index = await readJson<{ entries?: Record<string, IndexEntry> }>(
    path.join(storybookDir, "index.json"),
  );
  const graph = await readModuleGraph(
    storybookDir,
    new Set(Object.values(index?.entries ?? {}).map((entry) => entry.importPath)),
  );
  if (!graph || !index?.entries) {
    return all(`${STATS_FILENAME} or index.json is missing; build Storybook with --stats-json`);
  }
  if ("reason" in graph) {
    return all(graph.reason);
  }

  const toRepoPath = (name: string): string =>
    name.startsWith(".")
      ? path.relative(repoRoot, path.resolve(projectDir, name)).split(path.sep).join("/")
      : name;

  const importers = new Map(
    [...graph.importers].map(([name, parents]) => [toRepoPath(name), parents.map(toRepoPath)]),
  );

  const storiesByFile = new Map<string, string[]>();
  for (const entry of Object.values(index.entries)) {
    const file = toRepoPath(entry.importPath);
    const stories = storiesByFile.get(file) ?? [];
    storiesByFile.set(file, entry.type === "docs" ? stories : [...stories, entry.id]);
  }

  const storyFiles = [...storiesByFile.keys()];
  if (storyFiles.some((file) => !existsSync(path.join(repoRoot, file)))) {
    return all(`this build's story files are not under ${projectDir}; run from where it was built`);
  }
  if (storyFiles.some((file) => !importers.has(file))) {
    return all(`${STATS_FILENAME} does not match index.json; rebuild with --stats-json`);
  }

  const packageDirOf = (file: string): string => {
    let dir = path.posix.dirname(file);
    while (dir !== "." && !existsSync(path.join(repoRoot, dir, "package.json"))) {
      dir = path.posix.dirname(dir);
    }
    return dir;
  };

  const unresolvedStyleImport = await addStyleImports(importers, repoRoot);
  const unresolvedAssetReference =
    graph.bundler === "vite"
      ? await addViteAssetReferences(importers, repoRoot, projectDir)
      : undefined;

  const bundledPackages = new Set(
    [...importers.keys()]
      .filter((file) => !file.startsWith("/") && !file.includes("node_modules/"))
      .map(packageDirOf),
  );
  const storybookConfigDir = path.relative(repoRoot, path.join(projectDir, ".storybook"));
  const matches = (file: string, globs: string[]) =>
    globs.some((glob) => path.matchesGlob(file, glob));

  const staticDirs =
    configuredStaticDirs === undefined
      ? await readStaticDirs(path.join(repoRoot, storybookConfigDir), repoRoot, graph.bundler)
      : { dirs: configuredStaticDirs.map((dir) => path.posix.normalize(dir).replace(/\/$/, "")) };
  const staticDirOf = (file: string): string | undefined =>
    "dirs" in staticDirs
      ? staticDirs.dirs.find((dir) => dir === "." || file.startsWith(`${dir}/`))
      : undefined;
  // Bundlers list every file they import, so a file outside the graph can only reach a
  // story through a static folder, or a reference the graph could not show.
  const untraceable = (file: string): string | undefined => {
    if ("reason" in staticDirs) {
      return `${file} is not traceable but is in a package the Storybook bundles, and the Storybook's static folders are unknown (${staticDirs.reason}); set "staticDirs" in "onlyAffected"`;
    }
    if (unresolvedAssetReference) {
      const { file: referrer, reference } = unresolvedAssetReference;
      return `${file} is not traceable, and ${referrer} references "${reference}", which could not be resolved`;
    }
    return undefined;
  };

  // A story file the index leaves out, such as one excluded by tags, still renders no
  // story of its own, so the trace ends there like at any other story file.
  const storyGlobs = await readStoryGlobs(path.join(repoRoot, storybookConfigDir), repoRoot);
  for (const file of storyGlobs ? importers.keys() : []) {
    if (
      !storiesByFile.has(file) &&
      !file.startsWith("/") &&
      !file.includes("node_modules/") &&
      matches(file, storyGlobs!)
    ) {
      storiesByFile.set(file, []);
    }
  }

  const seeds: string[] = [];
  const ignoredFiles: string[] = [];
  const lockfiles: string[] = [];
  const tsconfigs: string[] = [];
  const manifests: string[] = [];

  for (const file of changedFiles) {
    const isRootFile = !file.includes("/");
    const inBundledPackage = bundledPackages.has(packageDirOf(file));

    if (matches(file, untraced)) {
      ignoredFiles.push(file);
    } else if (matches(file, externals)) {
      return all(`${file} matches "externals"`, file);
    } else if (staticDirOf(file) !== undefined) {
      return all(`${file} is in the Storybook static folder ${staticDirOf(file)}`, file);
    } else if (importers.has(file)) {
      seeds.push(file);
    } else if (file.startsWith(`${storybookConfigDir}/`)) {
      return all(`${file} is Storybook configuration`, file);
    } else if (NON_RENDERING.test(file)) {
      ignoredFiles.push(file);
    } else if (LOCKFILE.test(file) && (isRootFile || inBundledPackage)) {
      lockfiles.push(file);
    } else if (TSCONFIG.test(file) && (isRootFile || inBundledPackage)) {
      tsconfigs.push(file);
    } else if (CONFIG_FILE.test(file) && (isRootFile || inBundledPackage)) {
      return all(`build configuration changed (${file})`, file);
    } else if (BUILD_INPUT.test(file) && (isRootFile || inBundledPackage)) {
      return all(`build configuration changed (${file})`, file);
    } else if (PACKAGE_MANIFEST.test(file) && (isRootFile || inBundledPackage)) {
      manifests.push(file);
    } else if (CODE_FILE.test(file)) {
      ignoredFiles.push(file);
    } else if (STYLE_FILE.test(file) && unresolvedStyleImport && inBundledPackage) {
      const { file: importer, specifier } = unresolvedStyleImport;
      return all(
        `${file} is not traceable, and ${importer} imports "${specifier}", which could not be resolved`,
        file,
      );
    } else if (STYLE_FILE.test(file)) {
      // Stylesheets load through imports like code, so one outside the graph cannot render.
      ignoredFiles.push(file);
    } else if (inBundledPackage && untraceable(file)) {
      return all(untraceable(file)!, file);
    } else {
      ignoredFiles.push(file);
    }
  }

  for (const manifest of manifests) {
    const changed = `package manifest changed (${manifest})`;
    if (!readBaseFile) {
      return all(changed, manifest);
    }
    const current = path.join(repoRoot, manifest);
    const before = await readBaseFile(manifest);
    const after = existsSync(current) ? await readFile(current, "utf-8") : undefined;
    if (before === undefined || after === undefined) {
      return all(`${changed} and was ${before === undefined ? "added" : "deleted"}`, manifest);
    }

    let fields: string[];
    try {
      fields = diffBundlingFields(before, after);
    } catch (error) {
      return all(
        `${changed} and could not be compared (${error instanceof Error ? error.message : String(error)})`,
        manifest,
      );
    }
    if (fields.length > 0) {
      return all(`package manifest changed (${manifest}: ${fields.join(", ")})`, manifest);
    }
    ignoredFiles.push(manifest);
  }

  if (readBaseFile) {
    const started = performance.now();
    const unchanged = new Set<string>();
    await Promise.all(
      seeds.filter(canCompareOutput).map(async (seed) => {
        const current = path.join(repoRoot, seed);
        const [before, after] = await Promise.all([
          readBaseFile(seed).catch(() => undefined),
          readFile(current, "utf-8").catch(() => undefined),
        ]);
        if (
          before !== undefined &&
          after !== undefined &&
          (await compilesToSameOutput(seed, before, after))
        ) {
          unchanged.add(seed);
        }
      }),
    );
    if (unchanged.size > 0) {
      unchangedOutput = {
        files: seeds.filter((seed) => unchanged.has(seed)),
        durationMs: Math.round(performance.now() - started),
      };
      seeds.splice(0, seeds.length, ...seeds.filter((seed) => !unchanged.has(seed)));
      ignoredFiles.push(...unchangedOutput.files);
    }
  }

  if (tsconfigs.length > 0) {
    const workspaceNames = await Promise.all(
      [...bundledPackages].map(
        async (dir) =>
          (await readJson<{ name?: unknown }>(path.join(repoRoot, dir, "package.json")))?.name,
      ),
    );
    const packageNames =
      graph.packages &&
      new Set([
        ...graph.packages,
        ...workspaceNames.filter((name): name is string => typeof name === "string"),
      ]);
    const modules = [...importers.keys()];

    for (const tsconfig of tsconfigs) {
      const changed = `build configuration changed (${tsconfig})`;
      if (!readBaseFile) {
        return all(changed, tsconfig);
      }
      const current = path.join(repoRoot, tsconfig);
      const before = await readBaseFile(tsconfig);
      const after = existsSync(current) ? await readFile(current, "utf-8") : undefined;
      if (before === undefined || after === undefined) {
        return all(
          `${changed.slice(0, -1)} and was ${before === undefined ? "added" : "deleted"})`,
          tsconfig,
        );
      }
      const result = await classifyTsconfigChange({
        file: tsconfig,
        repoRoot,
        before,
        after,
        modules,
        packageNames,
      });
      if (!result.ignored) {
        return all(result.reason, tsconfig);
      }
      ignoredFiles.push(tsconfig);
    }
  }

  const unbundledDependencies: UnbundledDependencies[] = [];
  for (const lockfile of lockfiles) {
    const changed = `dependencies changed (${lockfile})`;
    if (!readBaseFile || !isSupportedLockfile(lockfile)) {
      return all(changed, lockfile);
    }
    if (!graph.packages) {
      return all(
        `${changed} and ${STATS_FILENAME} does not show which packages are bundled`,
        lockfile,
      );
    }

    let packages: string[];
    try {
      const current = path.join(repoRoot, lockfile);
      packages = diffLockfile(
        lockfile,
        await readBaseFile(lockfile),
        existsSync(current) ? await readFile(current, "utf-8") : undefined,
      );
    } catch (error) {
      return all(
        `${changed} and could not be compared (${error instanceof Error ? error.message : String(error)})`,
        lockfile,
      );
    }

    const rendering = packages.filter((name) => graph.packages!.has(name) || BUILD_TOOL.test(name));
    if (rendering.length > 0) {
      const more = rendering.length - MAX_LISTED_PACKAGES;
      const listed = rendering.slice(0, MAX_LISTED_PACKAGES).join(", ");
      return all(
        `dependencies changed (${lockfile}: ${listed}${more > 0 ? ` and ${more} more` : ""})`,
        lockfile,
      );
    }
    ignoredFiles.push(lockfile);
    unbundledDependencies.push({ lockfile, packages });
  }

  const reachedFrom = new Map<string, string | null>(seeds.map((seed) => [seed, null]));
  const chainTo = (file: string): string[] => {
    const chain: string[] = [];
    for (let node: string | null | undefined = file; node; node = reachedFrom.get(node)) {
      chain.unshift(node);
    }
    return chain;
  };

  const reachedStoryFiles: string[] = [];
  const queue = [...seeds];

  while (queue.length > 0) {
    const node = queue.shift()!;
    const isStoryFile = storiesByFile.has(node);
    const parents = importers.get(node) ?? [];

    if (isStoryFile) {
      reachedStoryFiles.push(node);
    } else if (parents.length === 0) {
      return all(
        `${chainTo(node).join(" <- ")} is an entry of the Storybook preview`,
        chainTo(node)[0],
      );
    }

    for (const parent of parents) {
      // Only stories that import other stories continue past a story file.
      if (isStoryFile && !storiesByFile.has(parent)) {
        continue;
      }

      if (!importers.has(parent)) {
        return all(`${chainTo(node).join(" <- ")} is loaded by ${parent}`, chainTo(node)[0]);
      }

      if (!reachedFrom.has(parent)) {
        reachedFrom.set(parent, node);
        queue.push(parent);
      }
    }
  }

  const affectedStoryFiles = reachedStoryFiles
    .map((file) => ({ file, storyIds: storiesByFile.get(file)!, via: chainTo(file) }))
    .filter((storyFile) => storyFile.storyIds.length > 0);

  return {
    mode: "some",
    storyIds: affectedStoryFiles.flatMap((storyFile) => storyFile.storyIds),
    storyFiles: affectedStoryFiles,
    ignoredFiles,
    unbundledDependencies,
    ...(unchangedOutput && { unchangedOutput }),
  };
};
