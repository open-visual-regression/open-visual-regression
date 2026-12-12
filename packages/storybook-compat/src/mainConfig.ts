import { readFile } from "node:fs/promises";
import path from "node:path";

const MAIN_CONFIG_FILES = ["ts", "js", "mjs", "cjs", "mts", "cts"].map((ext) => `main.${ext}`);

// The files Vite looks for in its root when no config file is given.
const VITE_CONFIG_FILES = ["js", "mjs", "ts", "cjs", "mts", "cts"].map(
  (ext) => `vite.config.${ext}`,
);

export type ConfigSource = { file: string; code: string };

/** Removes comments outside strings. */
export const stripComments = (source: string): string => {
  let result = "";
  let quote: string | undefined;
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    const next = source[i + 1];
    if (quote) {
      result += char;
      if (char === "\\") {
        result += next ?? "";
        i++;
      } else if (char === quote) {
        quote = undefined;
      }
    } else if (char === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      i = end === -1 ? source.length : end - 1;
    } else if (char === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      i = end === -1 ? source.length : end + 1;
      result += " ";
    } else {
      if (char === '"' || char === "'" || char === "`") {
        quote = char;
      }
      result += char;
    }
  }
  return result;
};

const readFirst = async (dir: string, names: string[]): Promise<ConfigSource | undefined> => {
  for (const name of names) {
    try {
      const source = await readFile(path.join(dir, name), "utf-8");
      return { file: path.join(dir, name), code: stripComments(source) };
    } catch {
      // Try the next name.
    }
  }
  return undefined;
};

/** The Storybook main config in `configDir`, without comments. */
export const readMainConfig = (configDir: string): Promise<ConfigSource | undefined> =>
  readFirst(configDir, MAIN_CONFIG_FILES);

/** The Vite config Vite finds in `root` on its own, without comments. */
export const readViteConfig = (root: string): Promise<ConfigSource | undefined> =>
  readFirst(root, VITE_CONFIG_FILES);
