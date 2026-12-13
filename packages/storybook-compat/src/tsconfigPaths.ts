import path from "node:path";
import { isDeepStrictEqual } from "node:util";

import { parse, printParseErrorCode, type ParseError } from "jsonc-parser";

type Tsconfig = {
  extends?: unknown;
  compilerOptions?: { baseUrl?: unknown; paths?: unknown; [option: string]: unknown };
  [field: string]: unknown;
};

type Paths = Record<string, string[]>;

export type TsconfigChange = { ignored: true } | { ignored: false; reason: string };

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

const usesConfigDir = (target: string): boolean => target.includes("${configDir}");

/** `paths` resolve from `baseUrl`, or else from the config that sets them. */
const findPathsBase = (file: string, config: Tsconfig): string | undefined => {
  const baseUrl = config.compilerOptions?.baseUrl;
  if (baseUrl === undefined) {
    return path.dirname(file);
  }
  return typeof baseUrl === "string" ? path.resolve(path.dirname(file), baseUrl) : undefined;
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
 * A tsconfig change is ignored when only `compilerOptions.paths` changed, and no changed alias
 * could change how a module in the graph resolves:
 * it doesn't point to one before or after, take over imports `baseUrl` resolved to one,
 * overlap another alias, or match a package the Storybook bundles.
 */
export const classifyTsconfigChange = ({
  file,
  repoRoot,
  before,
  after,
  modules,
  packageNames,
}: TsconfigPathsInput): TsconfigChange => {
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

  if (!isDeepStrictEqual(withoutPaths(base), withoutPaths(head))) {
    return changed("");
  }

  const aliases = [...new Set([...Object.keys(basePaths), ...Object.keys(headPaths)])].filter(
    (alias) => !isDeepStrictEqual(basePaths[alias], headPaths[alias]),
  );
  if (aliases.length === 0) {
    return { ignored: true };
  }

  if (base.extends !== undefined) {
    // A config's own `paths` replace the aliases of the config it extends.
    if (base.compilerOptions?.paths === undefined || head.compilerOptions?.paths === undefined) {
      return changed(", which extends another config whose aliases it replaces");
    }
    // Without a `baseUrl` of its own, its paths may resolve from the one it inherits.
    if (head.compilerOptions?.baseUrl === undefined) {
      return changed(", which extends another config and sets no baseUrl of its own");
    }
  }
  // `${configDir}` resolves from each config that extends this one.
  if (
    aliases.some((alias) =>
      [...(basePaths[alias] ?? []), ...(headPaths[alias] ?? [])].some(usesConfigDir),
    )
  ) {
    return changed(", and an alias uses ${configDir}");
  }
  const baseUrl = head.compilerOptions?.baseUrl;
  const pathsDir = findPathsBase(path.join(repoRoot, file), head);
  if (!pathsDir) {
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
      ...(basePaths[alias] ?? []),
      ...(headPaths[alias] ?? []),
      // With baseUrl, an import the alias matches would otherwise resolve from there.
      ...(baseUrl === undefined ? [] : [alias]),
    ].map((target) =>
      path.relative(repoRoot, path.resolve(pathsDir, target)).split(path.sep).join("/"),
    );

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
        return changed(`: alias "${alias}" can change how ${used} resolves`);
      }
    }
  }

  return { ignored: true };
};
