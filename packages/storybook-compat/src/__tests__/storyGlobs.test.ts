import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readStoryGlobs } from "../storyGlobs";

let repoRoot: string;
const configDir = (): string => path.join(repoRoot, "apps/web/.storybook");

const read = async (main: string, file = "main.ts") => {
  await writeFile(path.join(configDir(), file), main);
  return readStoryGlobs(configDir(), repoRoot);
};

beforeEach(async () => {
  repoRoot = await realpath(await mkdtemp(path.join(tmpdir(), "ovr-story-globs-")));
  await mkdir(configDir(), { recursive: true });
});

afterEach(async () => {
  await rm(repoRoot, { recursive: true, force: true });
});

describe("readStoryGlobs", () => {
  it("reads string globs relative to the repository", async () => {
    expect(
      await read(`// Stories and docs.
const config: StorybookConfig = {
  stories: [
    "../src/**/*.mdx", /* docs */
    '../src/**/*.stories.@(js|jsx|ts|tsx)',
    \`../../../packages/ui/src/[a-z]*.stories.tsx\`,
  ],
  addons: ["@storybook/addon-docs"],
};
export default config;`),
    ).toEqual([
      "apps/web/src/**/*.mdx",
      "apps/web/src/**/*.stories.@(js|jsx|ts|tsx)",
      "packages/ui/src/[a-z]*.stories.tsx",
    ]);
  });

  it("reads directory entries, with Storybook's default files", async () => {
    expect(
      await read(
        `module.exports = { stories: [{ directory: "../src/components", titlePrefix: "UI" }, { directory: "../src/pages", files: "*.stories.tsx" }] };`,
        "main.cjs",
      ),
    ).toEqual([
      "apps/web/src/components/**/*.@(mdx|stories.@(js|jsx|mjs|ts|tsx))",
      "apps/web/src/pages/*.stories.tsx",
    ]);
  });

  it.each([
    [
      "a function",
      "export default { stories: async (list) => [...list, '../src/**/*.stories.tsx'] };",
    ],
    ["a variable", "const stories = ['../src/**/*.stories.tsx'];\nexport default { stories };"],
    [
      "a computed entry",
      "export default { stories: [path.join(__dirname, '../src/**/*.stories.tsx')] };",
    ],
    ["a spread", "export default { stories: [...shared, '../src/**/*.stories.tsx'] };"],
    ["a negated glob", "export default { stories: ['!../src/**/*.test.stories.tsx'] };"],
    ["an empty list", "export default { stories: [] };"],
    ["no stories", "export default { addons: [] };"],
  ])("can't read stories set with %s", async (_, main) => {
    expect(await read(main)).toBeUndefined();
  });

  it("can't read stories without a main config", async () => {
    expect(await readStoryGlobs(configDir(), repoRoot)).toBeUndefined();
  });
});
