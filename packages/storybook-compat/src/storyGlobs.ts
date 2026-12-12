import { readFile } from "node:fs/promises";
import path from "node:path";

const MAIN_CONFIG_FILES = ["ts", "js", "mjs", "cjs", "mts", "cts"].map((ext) => `main.${ext}`);

// Storybook's default for a `{ directory }` entry without `files`.
const DEFAULT_FILES = "**/*.@(mdx|stories.@(js|jsx|mjs|ts|tsx))";

const STRING = /^(?:"([^"\\\n]*)"|'([^'\\\n]*)'|`([^`\\$\n]*)`)$/;
const PROPERTY = /^(directory|files|titlePrefix)\s*:\s*(.+)$/s;

/** Removes comments outside strings. */
const stripComments = (source: string): string => {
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

const readString = (literal: string): string | undefined => {
  const match = STRING.exec(literal.trim());
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined;
};

/** Splits at top-level commas, outside strings, brackets and braces. */
const splitTopLevel = (source: string): string[] | undefined => {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | undefined;
  let start = 0;
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (quote) {
      if (char === "\\") {
        i++;
      } else if (char === quote) {
        quote = undefined;
      }
    } else if (char === '"' || char === "'" || char === "`") {
      quote = char;
    } else if (char === "{" || char === "[" || char === "(") {
      depth++;
    } else if (char === "}" || char === "]" || char === ")") {
      depth--;
    } else if (char === "," && depth === 0) {
      parts.push(source.slice(start, i));
      start = i + 1;
    }
  }
  if (quote || depth !== 0) {
    return undefined;
  }
  parts.push(source.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
};

/** The text inside the array literal that starts at `open`, or undefined if it doesn't end. */
const arrayBody = (source: string, open: number): string | undefined => {
  let depth = 0;
  let quote: string | undefined;
  for (let i = open; i < source.length; i++) {
    const char = source[i]!;
    if (quote) {
      if (char === "\\") {
        i++;
      } else if (char === quote) {
        quote = undefined;
      }
    } else if (char === '"' || char === "'" || char === "`") {
      quote = char;
    } else if (char === "[") {
      depth++;
    } else if (char === "]" && --depth === 0) {
      return source.slice(open + 1, i);
    }
  }
  return undefined;
};

const readEntry = (entry: string): string | undefined => {
  const glob = readString(entry);
  if (glob !== undefined) {
    return glob;
  }
  if (!entry.startsWith("{") || !entry.endsWith("}")) {
    return undefined;
  }
  const properties = splitTopLevel(entry.slice(1, -1));
  if (!properties) {
    return undefined;
  }
  const values: Record<string, string> = {};
  for (const property of properties) {
    const match = PROPERTY.exec(property);
    const value = match ? readString(match[2]!) : undefined;
    if (!match || value === undefined) {
      return undefined;
    }
    values[match[1]!] = value;
  }
  return values.directory === undefined
    ? undefined
    : path.posix.join(values.directory, values.files ?? DEFAULT_FILES);
};

/**
 * Reads the `stories` globs from the Storybook main config without running it, relative to
 * the repository. Returns undefined when there is no main config or `stories` isn't a list
 * of plain strings and `{ directory, files }` objects.
 */
export const readStoryGlobs = async (
  configDir: string,
  repoRoot: string,
): Promise<string[] | undefined> => {
  let source: string | undefined;
  for (const name of MAIN_CONFIG_FILES) {
    try {
      source = await readFile(path.join(configDir, name), "utf-8");
      break;
    } catch {
      // Try the next extension.
    }
  }
  if (source === undefined) {
    return undefined;
  }

  const code = stripComments(source);
  const matches = [...code.matchAll(/\bstories\s*:\s*\[/g)];
  const outsideStrings = code.replace(
    /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g,
    '""',
  );
  if (matches.length !== 1 || (outsideStrings.match(/\bstories\b/g)?.length ?? 0) !== 1) {
    return undefined;
  }
  const match = matches[0]!;
  const body = arrayBody(code, match.index + match[0].length - 1);
  const entries = body === undefined ? undefined : splitTopLevel(body);
  if (!entries || entries.length === 0) {
    return undefined;
  }

  const configPath = path.relative(repoRoot, configDir).split(path.sep).join("/");
  const globs: string[] = [];
  for (const entry of entries) {
    const glob = readEntry(entry);
    if (glob === undefined || glob.startsWith("!")) {
      return undefined;
    }
    globs.push(path.posix.normalize(path.posix.join(configPath, glob)));
  }
  return globs;
};
