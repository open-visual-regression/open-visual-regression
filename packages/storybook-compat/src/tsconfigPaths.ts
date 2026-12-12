import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { parse, printParseErrorCode, type ParseError } from "jsonc-parser";

type Tsconfig = {
  extends?: unknown;
  compilerOptions?: { baseUrl?: unknown; paths?: unknown; [option: string]: unknown };
  [field: string]: unknown;
};

type Paths = Record<string, string[]>;

export type TsconfigChange = { ignored: true } | { ignored: false; reason: string };

const MAX_EXTENDS_DEPTH = 10;

const parseTsconfig = (text: string): Tsconfig => {
  const errors: ParseError[] = [];
  const value: unknown = parse(text, errors, { allowTrailingComma: true });
  if (errors.length > 0) {
    throw new Error(printParseErrorCode(errors[0]!.error));
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("it is not a JSON object");
  }
  return value as Tsconfig;
};

const readPaths = (config: Tsconfig): Paths => {
  const paths = config.compilerOptions?.paths ?? {};
  if (
    typeof paths !== "object" ||
    paths === null ||
    Array.isArray(paths) ||
    Object.values(paths).some(
      (targets) => !Array.isArray(targets) || targets.some((target) => typeof target !== "string"),
    )
  ) {
    throw new Error('"compilerOptions.paths" is not a map of path lists');
  }
  return paths as Paths;
};

const withoutPaths = (config: Tsconfig): Tsconfig => {
  const { paths: _, ...compilerOptions } = config.compilerOptions ?? {};
  return { ...config, compilerOptions };
};

/** Compares objects regardless of key order, and arrays in order. */
const sameJson = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => sameJson(item, b[i]))
    );
  }
  if (typeof a === "object" && a !== null && typeof b === "object" && b !== null) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    return (
      keysA.length === keysB.length &&
      keysA.every(
        (key) =>
          Object.hasOwn(b, key) &&
          sameJson((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
      )
    );
  }
  return a === b;
};

/** Finds an extended config like TypeScript: a path, or a file or `tsconfig.json` in a package. */
const resolveExtends = (file: string, entry: string): string | undefined => {
  if (entry.startsWith(".") || path.isAbsolute(entry)) {
    const resolved = path.resolve(path.dirname(file), entry);
    return [resolved, `${resolved}.json`].find((candidate) => existsSync(candidate));
  }
  const require = createRequire(file);
  for (const request of [entry, `${entry}.json`, `${entry}/tsconfig.json`]) {
    try {
      return require.resolve(request);
    } catch {
      // Try the next form.
    }
  }
  return undefined;
};

/**
 * The `baseUrl` directory set by this config or one it extends: null when none sets it, and
 * undefined when an extended config can't be read.
 */
const findBaseUrl = async (
  file: string,
  config: Tsconfig,
  depth = 0,
): Promise<string | null | undefined> => {
  const dir = path.dirname(file);
  const baseUrl = config.compilerOptions?.baseUrl;
  if (typeof baseUrl === "string") {
    return path.resolve(dir, baseUrl);
  }
  if (config.extends === undefined) {
    return null;
  }
  if (depth >= MAX_EXTENDS_DEPTH) {
    return undefined;
  }

  // TypeScript applies extended configs in order, so the last one that sets baseUrl wins.
  const extended = [
    ...(Array.isArray(config.extends) ? config.extends : [config.extends]),
  ].reverse();
  for (const entry of extended) {
    if (typeof entry !== "string") {
      return undefined;
    }
    const parent = resolveExtends(file, entry);
    if (!parent) {
      return undefined;
    }
    let parentConfig: Tsconfig;
    try {
      parentConfig = parseTsconfig(await readFile(parent, "utf-8"));
    } catch {
      return undefined;
    }
    const found = await findBaseUrl(parent, parentConfig, depth + 1);
    if (found !== null) {
      return found;
    }
  }
  return null;
};

/** `paths` resolve from `baseUrl`, or else from the config that sets them. */
const findPathsBase = async (file: string, config: Tsconfig): Promise<string | undefined> => {
  const baseUrl = await findBaseUrl(file, config);
  return baseUrl === null ? path.dirname(file) : baseUrl;
};

// Whether an import matching the alias could name the package or a file in it.
const aliasCouldMatchPackage = (alias: string, name: string): boolean => {
  const star = alias.indexOf("*");
  if (star === -1) {
    return alias === name || alias.startsWith(`${name}/`);
  }
  const prefix = alias.slice(0, star);
  return name.startsWith(prefix) || prefix.startsWith(`${name}/`) || prefix === name;
};

// Whether one import could match both aliases. TypeScript then picks the more specific one,
// so adding, removing or changing either changes where the other's imports resolve.
const aliasesOverlap = (a: string, b: string): boolean => {
  const [prefixA, suffixA] = a.split("*") as [string, string | undefined];
  const [prefixB, suffixB] = b.split("*") as [string, string | undefined];
  if (suffixA === undefined && suffixB === undefined) {
    return a === b;
  }
  if (suffixA === undefined) {
    return a.startsWith(prefixB) && a.endsWith(suffixB!);
  }
  if (suffixB === undefined) {
    return b.startsWith(prefixA) && b.endsWith(suffixA);
  }
  return prefixA.startsWith(prefixB) || prefixB.startsWith(prefixA);
};

export type TsconfigPathsInput = {
  /** The changed tsconfig, relative to the repository. */
  file: string;
  repoRoot: string;
  before: string;
  after: string;
  /** Modules in the graph, relative to the repository. */
  modules: string[];
  /** Names of the packages the Storybook bundles, from node_modules and the workspace. */
  packageNames: Set<string> | undefined;
};

/**
 * A tsconfig change is ignored when only `compilerOptions.paths` changed, no changed alias
 * points to a module in the graph before or after, no changed alias overlaps another alias,
 * and no changed alias could match a package the Storybook bundles, which the alias would
 * then replace.
 */
export const classifyTsconfigChange = async ({
  file,
  repoRoot,
  before,
  after,
  modules,
  packageNames,
}: TsconfigPathsInput): Promise<TsconfigChange> => {
  const changed = (detail: string): TsconfigChange => ({
    ignored: false,
    reason: `build configuration changed (${file}${detail})`,
  });

  let base: Tsconfig;
  let head: Tsconfig;
  let basePaths: Paths;
  let headPaths: Paths;
  try {
    base = parseTsconfig(before);
    head = parseTsconfig(after);
    basePaths = readPaths(base);
    headPaths = readPaths(head);
  } catch (error) {
    return changed(
      ` and could not be compared: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (!sameJson(withoutPaths(base), withoutPaths(head))) {
    return changed("");
  }

  const aliases = [...new Set([...Object.keys(basePaths), ...Object.keys(headPaths)])].filter(
    (alias) => !sameJson(basePaths[alias], headPaths[alias]),
  );
  if (aliases.length === 0) {
    return { ignored: true };
  }

  const absolute = path.join(repoRoot, file);
  const [baseDir, headDir] = await Promise.all([
    findPathsBase(absolute, base),
    findPathsBase(absolute, head),
  ]);
  if (!baseDir || !headDir) {
    return changed(", and the directory its paths resolve from is unknown");
  }

  if (!packageNames) {
    return changed(", and the stats do not show which packages are bundled");
  }

  const allAliases = [...new Set([...Object.keys(basePaths), ...Object.keys(headPaths)])];

  for (const alias of aliases) {
    const overlapping = allAliases.find((other) => other !== alias && aliasesOverlap(alias, other));
    if (overlapping) {
      return changed(`: alias "${alias}" overlaps alias "${overlapping}"`);
    }

    const shadowed = [...packageNames].find((name) => aliasCouldMatchPackage(alias, name));
    if (shadowed) {
      return changed(`: alias "${alias}" could match the bundled package ${shadowed}`);
    }

    const targets = [
      ...(basePaths[alias] ?? []).map((target) => path.resolve(baseDir, target)),
      ...(headPaths[alias] ?? []).map((target) => path.resolve(headDir, target)),
    ].map((target) => path.relative(repoRoot, target).split(path.sep).join("/"));

    for (const target of targets) {
      const star = target.indexOf("*");
      const used =
        star === -1
          ? modules.find(
              (module) =>
                module === target ||
                module.startsWith(`${target}.`) ||
                module.startsWith(`${target}/`),
            )
          : modules.find((module) => module.startsWith(target.slice(0, star)));
      if (used) {
        return changed(`: alias "${alias}" points to ${used}, which the Storybook bundles`);
      }
    }
  }

  return { ignored: true };
};
