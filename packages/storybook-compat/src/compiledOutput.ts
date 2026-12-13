import path from "node:path";

import { transform, type Loader } from "esbuild";

const LOADERS: Record<string, Loader> = {
  ".ts": "ts",
  ".mts": "ts",
  ".cts": "ts",
  ".tsx": "tsx",
  ".js": "jsx",
  ".mjs": "jsx",
  ".cjs": "jsx",
  ".jsx": "jsx",
};

/** Larger files are always traced, since comparing them would take longer than it saves. */
export const MAX_COMPARED_BYTES = 512 * 1024;

// A decorator can turn types into runtime metadata, which this comparison can't see.
const DECORATOR = /^\s*@[A-Za-z_$]/m;

// esbuild drops JSX pragmas when it leaves JSX as it is, so they're compared separately.
// It keeps the other comments that change how code compiles, like `/* @__PURE__ */`.
const JSX_PRAGMA = /@jsx(?:ImportSource|Frag|Runtime)?\s+[^\s*]+/g;

const jsxPragmas = (source: string): string => (source.match(JSX_PRAGMA) ?? []).join("\n");

export const canCompareOutput = (file: string): boolean => path.extname(file) in LOADERS;

const compile = async (file: string, source: string): Promise<string> =>
  (
    await transform(source, {
      loader: LOADERS[path.extname(file)],
      sourcefile: file,
      jsx: "preserve",
      legalComments: "none",
      charset: "utf8",
      // Keeps every import that isn't `import type`, since one can load a module for its
      // side effects. A changed import then always counts as a change.
      tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: true } },
      logLevel: "silent",
    })
  ).code;

/**
 * Whether two versions of a module compile to the same JavaScript once types, comments and
 * formatting are stripped, so the change can't alter what renders. Returns false whenever it
 * can't tell, such as for a large file, one with decorators, one whose JSX pragmas changed, or one that fails to compile.
 */
export const compilesToSameOutput = async (
  file: string,
  before: string,
  after: string,
): Promise<boolean> => {
  if (
    !canCompareOutput(file) ||
    Buffer.byteLength(before) > MAX_COMPARED_BYTES ||
    Buffer.byteLength(after) > MAX_COMPARED_BYTES ||
    DECORATOR.test(before) ||
    DECORATOR.test(after) ||
    jsxPragmas(before) !== jsxPragmas(after)
  ) {
    return false;
  }
  try {
    const [compiledBefore, compiledAfter] = await Promise.all([
      compile(file, before),
      compile(file, after),
    ]);
    return compiledBefore === compiledAfter;
  } catch {
    return false;
  }
};
