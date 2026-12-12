/** `package.json` fields that change how a bundler resolves or builds a package. */
export const BUNDLING_FIELDS = [
  "exports",
  "imports",
  "main",
  "module",
  "browser",
  // Older entry fields Vite still resolves, and the stylesheet entry Sass and PostCSS read.
  "jsnext:main",
  "jsnext",
  "style",
  "types",
  "sideEffects",
  "type",
  "dependencies",
  "peerDependencies",
  "optionalDependencies",
  "workspaces",
  // Configuration Babel, PostCSS and browserslist read from package.json.
  "browserslist",
  "babel",
  "postcss",
] as const;

const parse = (text: string): Record<string, unknown> => {
  const value: unknown = JSON.parse(text);
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("it is not a JSON object");
  }
  return value as Record<string, unknown>;
};

/**
 * Lists the bundling fields that differ between two versions of a `package.json`.
 * Throws when either version cannot be parsed.
 */
export const diffBundlingFields = (before: string, after: string): string[] => {
  const base = parse(before);
  const head = parse(after);
  // Key order matters in fields like `exports`, so compare the serialized values as they are.
  return BUNDLING_FIELDS.filter(
    (field) => JSON.stringify(base[field]) !== JSON.stringify(head[field]),
  );
};
