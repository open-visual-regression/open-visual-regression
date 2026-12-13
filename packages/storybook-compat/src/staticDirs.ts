import path from "node:path";

import type { Expression, Program } from "oxc-parser";

import {
  countMentions,
  readConfigField,
  readKey,
  readMainConfig,
  readString,
  readViteConfig,
  type ConfigFile,
} from "./mainConfig";

export type StaticDirs = { dirs: string[] } | { reason: string };

type ParsedConfig = ConfigFile & { program: Program };

const toRepoPath = (file: string, repoRoot: string): string =>
  path.relative(repoRoot, file).split(path.sep).join("/") || ".";

const unreadable = (field: string, config: ConfigFile, repoRoot: string): StaticDirs => ({
  reason: `could not read "${field}" from ${toRepoPath(config.file, repoRoot)}`,
});

/** The folder a `staticDirs` entry serves: a path, or the `from` of `{ from, to }`. */
const readStaticDir = (entry: Expression | null): string | undefined => {
  if (entry?.type !== "ObjectExpression") {
    return entry ? readString(entry) : undefined;
  }
  let from: string | undefined;
  for (const property of entry.properties) {
    if (property.type !== "Property" || property.computed || property.kind !== "init") {
      return undefined;
    }
    const value = readString(property.value);
    if (value === undefined) {
      return undefined;
    }
    from = readKey(property.key) === "from" ? value : from;
  }
  return from;
};

const readMainStaticDirs = (
  main: ParsedConfig,
  configDir: string,
  repoRoot: string,
): StaticDirs => {
  const value = readConfigField(main.program, "staticDirs");
  if (value === null) {
    return { dirs: [] };
  }
  if (value?.type !== "ArrayExpression") {
    return unreadable("staticDirs", main, repoRoot);
  }
  const dirs: string[] = [];
  for (const element of value.elements) {
    const dir = element?.type === "SpreadElement" ? undefined : readStaticDir(element);
    if (dir === undefined) {
      return unreadable("staticDirs", main, repoRoot);
    }
    dirs.push(toRepoPath(path.resolve(configDir, dir), repoRoot));
  }
  return { dirs };
};

/**
 * Storybook's Vite builder also serves Vite's public folder in production builds: the
 * `publicDir` of the Vite config in the folder above the config dir, or else `public`.
 */
const readVitePublicDir = async (
  main: ParsedConfig,
  configDir: string,
  repoRoot: string,
): Promise<StaticDirs> => {
  if (countMentions(main.program, "viteConfigPath") > 0) {
    return {
      reason: `${toRepoPath(main.file, repoRoot)} sets "viteConfigPath", so Vite's public folder is unknown`,
    };
  }
  const root = path.dirname(configDir);
  const vite = await readViteConfig(root);
  const value = vite ? vite.program && readConfigField(vite.program, "publicDir") : null;
  if (value === null) {
    return { dirs: [toRepoPath(path.join(root, "public"), repoRoot)] };
  }
  if (value?.type === "Literal" && value.value === false) {
    return { dirs: [] };
  }
  const dir = value && readString(value);
  if (dir === undefined) {
    return unreadable("publicDir", vite!, repoRoot);
  }
  return { dirs: dir === "" ? [] : [toRepoPath(path.resolve(root, dir), repoRoot)] };
};

/**
 * Reads the folders Storybook serves as static files without running its config, relative
 * to the repository: `staticDirs` from the main config, and on Vite, Vite's public folder.
 * Returns a reason when one of them can't be read.
 */
export const readStaticDirs = async (
  configDir: string,
  repoRoot: string,
  bundler: "vite" | "webpack",
): Promise<StaticDirs> => {
  const main = await readMainConfig(configDir);
  if (!main) {
    return { reason: `no Storybook main config was found in ${toRepoPath(configDir, repoRoot)}` };
  }
  // The Angular builder also serves the assets listed in angular.json.
  if (/@storybook\/angular\b|@analogjs\/storybook-angular\b/.test(main.source)) {
    return {
      reason: `${toRepoPath(main.file, repoRoot)} uses Angular, which also serves the assets in angular.json`,
    };
  }

  const { program } = main;
  if (!program) {
    return { reason: `could not parse ${toRepoPath(main.file, repoRoot)}` };
  }

  const fromMain = readMainStaticDirs({ ...main, program }, configDir, repoRoot);
  if ("reason" in fromMain || bundler !== "vite") {
    return fromMain;
  }
  const publicDir = await readVitePublicDir({ ...main, program }, configDir, repoRoot);
  return "reason" in publicDir ? publicDir : { dirs: [...fromMain.dirs, ...publicDir.dirs] };
};
