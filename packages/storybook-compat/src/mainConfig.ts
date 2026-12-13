import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  parseSync,
  Visitor,
  type Expression,
  type ObjectExpression,
  type Program,
  type PropertyKey,
} from "oxc-parser";

const MAIN_CONFIG_FILES = ["ts", "js", "mjs", "cjs", "mts", "cts"].map((ext) => `main.${ext}`);

// The files Vite looks for in its root when no config file is given.
const VITE_CONFIG_FILES = ["js", "mjs", "ts", "cjs", "mts", "cts"].map(
  (ext) => `vite.config.${ext}`,
);

// Helpers that return the config they're given, like Vite's `defineConfig`.
const CONFIG_HELPERS = new Set(["defineConfig", "defineMain"]);

/** A config file. `program` is undefined when the file can't be parsed. */
export type ConfigFile = { file: string; source: string; program: Program | undefined };

const readFirst = async (dir: string, names: string[]): Promise<ConfigFile | undefined> => {
  for (const name of names) {
    const file = path.join(dir, name);
    let source: string;
    try {
      source = await readFile(file, "utf-8");
    } catch {
      continue;
    }
    const { program, errors } = parseSync(file, source);
    return { file, source, program: errors.length > 0 ? undefined : program };
  }
  return undefined;
};

/** The Storybook main config in `configDir`. */
export const readMainConfig = (configDir: string): Promise<ConfigFile | undefined> =>
  readFirst(configDir, MAIN_CONFIG_FILES);

/** The Vite config Vite finds in `root` on its own. */
export const readViteConfig = (root: string): Promise<ConfigFile | undefined> =>
  readFirst(root, VITE_CONFIG_FILES);

/** How many identifiers and strings in the program are `name`. */
export const countMentions = (program: Program, name: string): number => {
  let count = 0;
  new Visitor({
    Identifier: (node) => {
      count += node.name === name ? 1 : 0;
    },
    Literal: (node) => {
      count += node.value === name ? 1 : 0;
    },
  }).visit(program);
  return count;
};

/** The value of a string literal, or of a template literal without expressions. */
export const readString = (node: Expression): string | undefined => {
  if (node.type === "Literal") {
    return typeof node.value === "string" ? node.value : undefined;
  }
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? undefined;
  }
  return undefined;
};

export const readKey = (key: PropertyKey): string | undefined =>
  key.type === "Identifier" ? key.name : readString(key as Expression);

const findConst = (program: Program, name: string): Expression | undefined => {
  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    if (declaration?.type !== "VariableDeclaration" || declaration.kind !== "const") {
      continue;
    }
    const declarator = declaration.declarations.find(
      ({ id }) => id.type === "Identifier" && id.name === name,
    );
    if (declarator) {
      return declarator.init ?? undefined;
    }
  }
  return undefined;
};

/**
 * Follows a config through `satisfies`, `defineConfig(…)`, `() => ({…})` and a `const`
 * declared once and used once, to the expression that holds it.
 */
const unwrap = (program: Program, node: Expression): Expression => {
  switch (node.type) {
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "TSNonNullExpression":
    case "ParenthesizedExpression":
      return unwrap(program, node.expression);
    case "CallExpression": {
      const [argument] = node.arguments;
      return node.callee.type === "Identifier" &&
        CONFIG_HELPERS.has(node.callee.name) &&
        node.arguments.length === 1 &&
        argument!.type !== "SpreadElement"
        ? unwrap(program, argument!)
        : node;
    }
    case "ArrowFunctionExpression":
      return node.expression ? unwrap(program, node.body as Expression) : node;
    case "Identifier": {
      // A const that is also changed or read elsewhere could hold more than its initializer.
      const init = countMentions(program, node.name) === 2 && findConst(program, node.name);
      return init ? unwrap(program, init) : node;
    }
    default:
      return node;
  }
};

const isModuleExports = (node: Expression): boolean =>
  node.type === "MemberExpression" &&
  !node.computed &&
  node.object.type === "Identifier" &&
  node.object.name === "module" &&
  node.property.type === "Identifier" &&
  node.property.name === "exports";

/** The default export, or what's assigned to `module.exports`. */
const findDefaultExport = (program: Program): Expression | undefined => {
  for (const statement of program.body) {
    if (statement.type === "ExportDefaultDeclaration") {
      return statement.declaration as Expression;
    }
    if (
      statement.type === "ExpressionStatement" &&
      statement.expression.type === "AssignmentExpression" &&
      isModuleExports(statement.expression.left as Expression)
    ) {
      return statement.expression.right;
    }
  }
  return undefined;
};

const findProperty = (config: ObjectExpression, name: string) =>
  config.properties.find(
    (property) =>
      property.type === "Property" && !property.computed && readKey(property.key) === name,
  );

/**
 * Reads a top-level field of a config file without running it. Returns its value, null when
 * the config doesn't set it, and undefined when the config isn't a plain object, or the field
 * is set more than once or changed after it's declared.
 */
export const readConfigField = (program: Program, name: string): Expression | null | undefined => {
  const mentions = countMentions(program, name);
  if (mentions > 1) {
    return undefined;
  }

  const exported = findDefaultExport(program);
  if (!exported) {
    // A Storybook main config can export each field by name instead.
    const value = findConst(program, name);
    return value ?? (mentions === 0 ? null : undefined);
  }

  const config = unwrap(program, exported);
  if (
    config.type !== "ObjectExpression" ||
    config.properties.some((property) => property.type === "SpreadElement")
  ) {
    return undefined;
  }
  const property = findProperty(config, name);
  if (!property || property.type !== "Property") {
    return mentions === 0 ? null : undefined;
  }
  return property.kind === "init" && !property.method && !property.shorthand
    ? (property.value as Expression)
    : undefined;
};
