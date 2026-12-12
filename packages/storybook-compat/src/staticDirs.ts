import path from "node:path";

import { readMainConfig, readViteConfig, type ConfigSource } from "./mainConfig";

const STRING = String.raw`(?:"[^"\\\n]*"|'[^'\\\n]*'|\`[^\`\\$\n]*\`)`;
const ENTRY = new RegExp(
  String.raw`^(?:${STRING}|\{\s*(?:from|to)\s*:\s*${STRING}\s*,\s*(?:from|to)\s*:\s*${STRING}\s*,?\s*\})$`,
);
const FROM = new RegExp(String.raw`\bfrom\s*:\s*(${STRING})`);
const PUBLIC_DIR = new RegExp(String.raw`\bpublicDir\s*:\s*(${STRING}|false)\s*[,}\n]`);

export type StaticDirs = { dirs: string[] } | { reason: string };

const unquote = (literal: string): string => literal.slice(1, -1);

const toRepoPath = (file: string, repoRoot: string): string =>
  path.relative(repoRoot, file).split(path.sep).join("/") || ".";

/** Splits the inside of an array literal at its top-level commas. */
const splitEntries = (source: string): string[] => {
  const entries: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === "{") {
      depth++;
    } else if (char === "}") {
      depth--;
    } else if (char === "," && depth === 0) {
      entries.push(source.slice(start, i));
      start = i + 1;
    }
  }
  entries.push(source.slice(start));
  return entries.map((entry) => entry.trim()).filter(Boolean);
};

const countMentions = (code: string, name: string): number =>
  code.match(new RegExp(String.raw`\b${name}\b`, "g"))?.length ?? 0;

const readMainStaticDirs = (
  main: ConfigSource,
  configDir: string,
  repoRoot: string,
): StaticDirs => {
  const unreadable = {
    reason: `"staticDirs" in ${toRepoPath(main.file, repoRoot)} is not a list of plain strings`,
  };
  const mentions = countMentions(main.code, "staticDirs");
  if (mentions === 0) {
    return { dirs: [] };
  }
  const match = /\bstaticDirs\s*:\s*\[([^\]]*)\]/.exec(main.code);
  if (mentions > 1 || !match) {
    return unreadable;
  }

  const dirs: string[] = [];
  for (const entry of splitEntries(match[1]!)) {
    if (!ENTRY.test(entry)) {
      return unreadable;
    }
    const from = entry.startsWith("{") ? FROM.exec(entry)?.[1] : entry;
    if (from === undefined) {
      return unreadable;
    }
    dirs.push(toRepoPath(path.resolve(configDir, unquote(from)), repoRoot));
  }
  return { dirs };
};

/**
 * Storybook's Vite builder also serves Vite's public folder in production builds: the
 * `publicDir` of the Vite config in the folder above the config dir, or else `public`.
 */
const readVitePublicDir = async (
  main: ConfigSource,
  configDir: string,
  repoRoot: string,
): Promise<StaticDirs> => {
  if (countMentions(main.code, "viteConfigPath") > 0) {
    return {
      reason: `${toRepoPath(main.file, repoRoot)} sets "viteConfigPath", so Vite's public folder is unknown`,
    };
  }
  const root = path.dirname(configDir);
  const vite = await readViteConfig(root);
  const mentions = vite ? countMentions(vite.code, "publicDir") : 0;
  if (!vite || mentions === 0) {
    return { dirs: [toRepoPath(path.join(root, "public"), repoRoot)] };
  }
  const match = PUBLIC_DIR.exec(vite.code);
  if (mentions > 1 || !match) {
    return {
      reason: `"publicDir" in ${toRepoPath(vite.file, repoRoot)} is not a plain string or false`,
    };
  }
  const value = match[1]!;
  return value === "false" || value.length === 2
    ? { dirs: [] }
    : { dirs: [toRepoPath(path.resolve(root, unquote(value)), repoRoot)] };
};

/**
 * Reads the folders Storybook serves as static files without running its config, relative
 * to the repository: `staticDirs` from the main config, and on Vite, Vite's public folder.
 * Returns a reason when one of them can't be read as plain literals.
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
  if (/@storybook\/angular\b|@analogjs\/storybook-angular\b/.test(main.code)) {
    return {
      reason: `${toRepoPath(main.file, repoRoot)} uses Angular, which also serves the assets in angular.json`,
    };
  }

  const fromMain = readMainStaticDirs(main, configDir, repoRoot);
  if ("reason" in fromMain || bundler !== "vite") {
    return fromMain;
  }
  const publicDir = await readVitePublicDir(main, configDir, repoRoot);
  return "reason" in publicDir ? publicDir : { dirs: [...fromMain.dirs, ...publicDir.dirs] };
};
