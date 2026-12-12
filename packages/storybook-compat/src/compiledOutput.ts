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

// Comments that change how a bundler compiles or tree-shakes the code around them: JSX
// pragmas, bundler hints and purity annotations.
const COMMENT = /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
const ANNOTATION = /@jsx|webpack[A-Z]|turbopack[A-Z]|@vite-ignore|__PURE__|__NO_SIDE_EFFECTS__/;

const annotationsIn = (source: string): string =>
  (source.match(COMMENT) ?? [])
    .filter((comment) => ANNOTATION.test(comment))
    .map((comment) =>
      comment
        .replace(/^\/[/*]|\*\/$/g, "")
        .replace(/^\s*\*+/gm, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .join("\n");

export const canCompareOutput = (file: string): boolean => path.extname(file) in LOADERS;

const compile = async (file: string, source: string): Promise<string> =>
  (
    await transform(source, {
      loader: LOADERS[path.extname(file)],
      sourcefile: file,
      jsx: "preserve",
      minifyWhitespace: true,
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
 * can't tell, such as for a large file, one with decorators, one whose JSX pragmas or bundler
 * hints changed, or one that fails to compile.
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
    annotationsIn(before) !== annotationsIn(after)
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
