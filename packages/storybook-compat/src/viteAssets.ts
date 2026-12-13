import { realpathSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { STYLE_FILE } from "./styleImports";

export type UnresolvedAssetReference = { file: string; reference: string };

const SCRIPT_FILE = /\.([cm]?[jt]sx?|vue|svelte|mdx|astro)$/;
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/g;
// Vite also rewrites the plain strings in image-set(), like image-set("./a.png" 1x).
const IMAGE_SET = /image-set\(((?:[\w-]{1,256}\([^)]*\)|[^)])*)\)/g;
const QUOTED = /"([^"]*)"|'([^']*)'/g;
const NEW_URL = /new\s+URL\s*\(([^()]*?),\s*import\.meta\.url\s*,?\s*\)/g;
const STRING_LITERAL = /^\s*(?:"([^"\\\n]*)"|'([^'\\\n]*)'|`([^`\\$\n]*)`)\s*$/;
// A data URI, another host, or a fragment: not a file the bundler reads.
const NOT_A_FILE = /^(data:|[a-z][a-z0-9+.-]*:|\/\/|#)/i;
const INTERPOLATED = /\$|#\{|@\{|var\(/;

const isFile = (file: string): boolean => {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
};

/**
 * Resolves like Vite resolves `url()` and `new URL()`: relative to the file, `/` from the
 * Vite root, and `~` from node_modules. A `/` path that is not under the root is served
 * from a static folder, which returns `null`.
 */
const resolveReference = (
  reference: string,
  fromFile: string,
  rootDir: string,
): string | null | undefined => {
  const request = reference.replace(/[?#].*$/, "");
  const fromDir = path.dirname(fromFile);
  if (request.startsWith("/")) {
    const file = path.join(rootDir, request);
    return isFile(file) ? realpathSync(file) : null;
  }
  const candidates = [path.resolve(fromDir, request.replace(/^~/, ""))];

  if (request.startsWith("~")) {
    for (let dir = fromDir; ; dir = path.dirname(dir)) {
      candidates.push(path.join(dir, "node_modules", request.replace(/^~/, "")));
      if (dir === path.dirname(dir)) {
        break;
      }
    }
  }

  const found = candidates.find(isFile);
  return found ? realpathSync(found) : undefined;
};

const referencesIn = (source: string, file: string): (string | undefined)[] => {
  if (STYLE_FILE.test(file)) {
    return [
      ...[...source.matchAll(CSS_URL)].map(([, double, single, bare]) => double ?? single ?? bare),
      ...[...source.matchAll(IMAGE_SET)].flatMap(([, candidates]) =>
        [...candidates!.replace(CSS_URL, "").matchAll(QUOTED)].map(
          ([, double, single]) => double ?? single,
        ),
      ),
    ];
  }
  if (!source.includes("import.meta.url")) {
    return [];
  }
  // `undefined` marks an argument that is not a plain string, which Vite resolves at build time.
  return [...source.matchAll(NEW_URL)].map(([, argument]) => {
    const literal = STRING_LITERAL.exec(argument!);
    return literal ? (literal[1] ?? literal[2] ?? literal[3]) : undefined;
  });
};

/**
 * Vite's stats leave out files that stylesheets load with `url()` or `image-set()`, and that code loads with
 * `new URL(…, import.meta.url)`. Adds those files as imported by the file that references
 * them. Returns the first reference that could not be resolved, since a file outside the
 * graph could then still be loaded through it.
 */
export const addViteAssetReferences = async (
  importers: Map<string, string[]>,
  repoRoot: string,
  rootDir: string,
): Promise<UnresolvedAssetReference | undefined> => {
  const realRoot = realpathSync(repoRoot);
  const files = [...importers.keys()].filter(
    (file) =>
      (STYLE_FILE.test(file) || SCRIPT_FILE.test(file)) &&
      !file.startsWith("/") &&
      !file.includes("node_modules/"),
  );
  let unresolved: UnresolvedAssetReference | undefined;

  for (const file of files) {
    const absolute = path.join(repoRoot, file);
    let source: string;
    try {
      source = await readFile(absolute, "utf-8");
    } catch {
      continue;
    }

    for (const reference of referencesIn(source, file)) {
      if (reference === undefined) {
        unresolved ??= { file, reference: "new URL(…, import.meta.url)" };
        continue;
      }
      if (reference === "" || NOT_A_FILE.test(reference)) {
        continue;
      }
      const resolved = INTERPOLATED.test(reference)
        ? undefined
        : resolveReference(reference, absolute, rootDir);
      if (resolved === null) {
        continue;
      }
      if (!resolved) {
        unresolved ??= { file, reference };
        continue;
      }

      const asset = path.relative(realRoot, resolved).split(path.sep).join("/");
      if (asset.startsWith("../") || asset.includes("node_modules/")) {
        continue;
      }
      const parents = importers.get(asset) ?? [];
      if (!parents.includes(file)) {
        importers.set(asset, [...parents, file]);
      }
    }
  }

  return unresolved;
};
