import { readFile } from "node:fs/promises";
import path from "node:path";

const MAIN_CONFIG_FILES = ["ts", "js", "mjs", "cjs", "mts", "cts"].map((ext) => `main.${ext}`);

const STRING = String.raw`(?:"[^"\\\n]*"|'[^'\\\n]*'|\`[^\`\\$\n]*\`)`;
const ENTRY = new RegExp(
  String.raw`^(?:${STRING}|\{\s*(?:from|to)\s*:\s*${STRING}\s*,\s*(?:from|to)\s*:\s*${STRING}\s*,?\s*\})$`,
);
const FROM = new RegExp(String.raw`\bfrom\s*:\s*(${STRING})`);

export type StaticDirs = { dirs: string[] } | { reason: string };

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const unquote = (literal: string): string => literal.slice(1, -1);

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

/**
 * Reads `staticDirs` from the Storybook main config without running it, as directories
 * relative to the repository. Returns a reason when the config is missing or sets
 * `staticDirs` in a way that cannot be read as plain literals.
 */
export const readStaticDirs = async (configDir: string, repoRoot: string): Promise<StaticDirs> => {
  let source: string | undefined;
  let mainFile = "";
  for (const name of MAIN_CONFIG_FILES) {
    try {
      source = await readFile(path.join(configDir, name), "utf-8");
      mainFile = name;
      break;
    } catch {
      // Try the next extension.
    }
  }
  const configPath = path.relative(repoRoot, configDir).split(path.sep).join("/") || ".";
  if (source === undefined) {
    return { reason: `no Storybook main config was found in ${configPath}` };
  }

  const code = stripComments(source);
  const unreadable = {
    reason: `"staticDirs" in ${configPath}/${mainFile} is not a list of plain strings`,
  };
  const mentions = code.match(/\bstaticDirs\b/g)?.length ?? 0;
  if (mentions === 0) {
    return { dirs: [] };
  }
  const match = /\bstaticDirs\s*:\s*\[([^\]]*)\]/.exec(code);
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
    const dir = path.relative(repoRoot, path.resolve(configDir, unquote(from)));
    dirs.push(dir.split(path.sep).join("/"));
  }

  return { dirs };
};
