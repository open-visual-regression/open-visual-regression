import { parseSync } from "oxc-parser";
import { expect, it } from "vitest";

import { readConfigField, readString } from "../mainConfig";

const readField = (source: string, name: string) => {
  const value = readConfigField(parseSync("main.ts", source).program, name);
  return value && readString(value);
};

it.each([
  `export default { staticDirs: "a" };`,
  `export default { "staticDirs": \`a\` } satisfies StorybookConfig;`,
  `const config: StorybookConfig = { staticDirs: "a" };\nexport default config;`,
  `export default defineMain({ staticDirs: "a" });`,
  `export default defineConfig(({ mode }) => ({ staticDirs: "a" }));`,
  `module.exports = { staticDirs: "a" };`,
  `export const staticDirs = "a";`,
  `const config = {\n  staticDirs: "a",\n  viteFinal: async (config) => {\n    config.publicDir = "b";\n    return config;\n  },\n};\nexport default config;`,
])("reads the field from `%s`", (source) => {
  expect(readField(source, "staticDirs")).toBe("a");
});

it.each([
  `export default { stories: [] };`,
  `export const stories = [];`,
  `// staticDirs: ["../public"]\nexport default { stories: [] };`,
])("reads no field from `%s`", (source) => {
  expect(readField(source, "staticDirs")).toBeNull();
});

it.each([
  `export default { ...shared, stories: [] };`,
  `export default createConfig({ stories: [] });`,
  `export default mergeConfig(base, { publicDir: "a" });`,
  `const config = { stories: [] };\nconfig.staticDirs = ["a"];\nexport default config;`,
  `const config = { stories: [] };\nObject.assign(config, shared);\nexport default config;`,
  `const config = { stories: [] };\nconst set = (dirs) => {\n  config.staticDirs = dirs;\n};\nexport default config;`,
  `export default { staticDirs: "a", ["staticDirs"]: "b" };`,
  `const staticDirs = "a";\nexport default { staticDirs };`,
  `export default defineConfig(() => {\n  return { staticDirs: "a" };\n});`,
])("can't tell the field from `%s`", (source) => {
  expect(readConfigField(parseSync("main.ts", source).program, "staticDirs")).toBeUndefined();
});
