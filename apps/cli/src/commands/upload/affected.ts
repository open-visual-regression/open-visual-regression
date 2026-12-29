import path from "node:path";

import { findAffectedStories } from "@ovr/storybook-compat/affectedStories";
import type { StoryTarget } from "@ovr/storybook-compat/manifest";

import type { OnlyAffectedConfig } from "../../defineConfig";
import {
  countCommits,
  getRepoRoot,
  isAncestor,
  listChangedFiles,
  readFileAtCommit,
} from "../../git";
import type { BaseBuildLookup } from "./baseBuild";
import { findBranchPoint } from "./branchPoint";

const MAX_LISTED_STORY_FILES = 20;
const MAX_LISTED_PACKAGES = 10;

type FindUnaffectedTargetsInput = {
  base: BaseBuildLookup;
  branch: string;
  storybookDir: string;
  cwd: string;
  targets: StoryTarget[];
  config?: OnlyAffectedConfig;
  log?: (message: string) => void;
};

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message.split("\n")[0]! : String(error);

const toRepoGlobs = (globs: string[] | undefined, repoRoot: string, cwd: string): string[] => {
  const prefix = path.relative(repoRoot, cwd).split(path.sep).join("/");
  return (globs ?? []).map((glob) => (prefix ? path.posix.join(prefix, glob) : glob));
};

const short = (commit: string): string => commit.slice(0, 7);

type ResolveDiffBaseInput = {
  cwd: string;
  base: Extract<BaseBuildLookup, { status: "found" }>;
  config?: OnlyAffectedConfig;
  log: (message: string) => void;
};

/**
 * The commit to list changes from: where this branch left the main branch, when the last
 * main-branch build is in its history, so commits merged to the main branch since that build
 * don't count as this branch's changes. Otherwise the last main-branch build's commit.
 */
const resolveDiffBase = async ({
  cwd,
  base,
  config,
  log,
}: ResolveDiffBaseInput): Promise<string> => {
  const baseCommit = base.build.commitSha;
  const fallBack = (reason: string): string => {
    log(`Listing changes since the last main-branch build (${short(baseCommit)}): ${reason}.`);
    return baseCommit;
  };

  const mainRef = config?.mainRef ?? (base.mainBranch && `origin/${base.mainBranch}`);
  if (!mainRef) {
    return fallBack(
      'the server did not say which branch is the main branch; set "mainRef" in "onlyAffected"',
    );
  }

  const branchPoint = await findBranchPoint(cwd, mainRef);

  if (branchPoint.status !== "found") {
    return fallBack(
      branchPoint.status === "failed"
        ? branchPoint.reason
        : `${mainRef} was not found; fetch it, or set "mainRef" in "onlyAffected"`,
    );
  }

  const mergeBase = branchPoint.commit;
  if (mergeBase === baseCommit) {
    return baseCommit;
  }
  if (!(await isAncestor(cwd, baseCommit, mergeBase))) {
    return fallBack(
      `it is not in the history of the merge base with ${mainRef} (${short(mergeBase)})`,
    );
  }

  const behind = await countCommits(cwd, baseCommit, mergeBase);
  log(
    `Listing changes since the merge base with ${mainRef} (${short(mergeBase)}). The last main-branch build (${short(baseCommit)}) is ${behind} commit(s) behind it, so this build may show changes merged to the main branch since then.`,
  );
  return mergeBase;
};

export const findUnaffectedTargets = async ({
  base,
  branch,
  storybookDir,
  cwd,
  targets,
  config,
  log = console.log,
}: FindUnaffectedTargetsInput): Promise<string[]> => {
  const captureAll = (reason: string): string[] => {
    log(`Taking every snapshot: ${reason}.`);
    return [];
  };

  if (base.status === "missing") {
    return captureAll(base.reason);
  }

  if (branch === base.mainBranch) {
    return captureAll(`${branch} is the project's main branch`);
  }

  let repoRoot: string;
  try {
    repoRoot = await getRepoRoot(cwd);
  } catch (error) {
    return captureAll(`could not read the git history (${describeError(error)})`);
  }

  const diffBase = await resolveDiffBase({ cwd, base, config, log });

  let changedFiles: string[];
  try {
    changedFiles = await listChangedFiles(cwd, diffBase);
  } catch (error) {
    return captureAll(
      `could not list the files changed since ${diffBase} (${describeError(error)})`,
    );
  }

  const result = await findAffectedStories({
    storybookDir,
    repoRoot,
    projectDir: cwd,
    changedFiles,
    externals: toRepoGlobs(config?.externals, repoRoot, cwd),
    untraced: toRepoGlobs(config?.untraced, repoRoot, cwd),
    staticDirs: config?.staticDirs?.map((dir) =>
      path.relative(repoRoot, path.resolve(cwd, dir)).split(path.sep).join("/"),
    ),
    readBaseFile: (file) => readFileAtCommit(cwd, diffBase, file),
  });

  if (result.unchangedOutput) {
    const { files, durationMs } = result.unchangedOutput;
    log(
      `Left out ${files.length} changed file(s) that compile to the same code as before (${durationMs}ms).`,
    );
  }

  if (result.mode === "all") {
    return captureAll(result.reason);
  }

  const affected = new Set(result.storyIds);
  const unaffected = targets
    .filter((target) => !affected.has(target.id))
    .map((target) => target.id);

  log(
    `${targets.length - unaffected.length} of ${targets.length} stories are affected by ${changedFiles.length} changed file(s) since ${short(diffBase)}.`,
  );
  for (const { lockfile, packages } of result.unbundledDependencies) {
    const listed = packages.slice(0, MAX_LISTED_PACKAGES).join(", ");
    const more = packages.length - MAX_LISTED_PACKAGES;
    log(
      packages.length === 0
        ? `  ${lockfile} changed, but no package entries in it did.`
        : `  ${lockfile} changed only packages the Storybook does not bundle: ${listed}${more > 0 ? ` and ${more} more` : ""}.`,
    );
  }
  for (const storyFile of result.storyFiles.slice(0, MAX_LISTED_STORY_FILES)) {
    log(`  ${storyFile.file} (via ${storyFile.via[0]})`);
  }
  if (result.storyFiles.length > MAX_LISTED_STORY_FILES) {
    log(`  …and ${result.storyFiles.length - MAX_LISTED_STORY_FILES} more story files`);
  }

  return unaffected;
};
