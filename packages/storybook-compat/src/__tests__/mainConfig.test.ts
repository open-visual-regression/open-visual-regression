import { describe, expect, it } from "vitest";

import { stripComments } from "../mainConfig";

describe("stripComments", () => {
  it("removes line and block comments", () => {
    expect(stripComments(`a: 1, // note\n/* block\n */b: 2`)).toBe(`a: 1, \n b: 2`);
  });

  it.each([
    [`staticDirs: ["../public/*"], stories: ["../src/**/*.mdx"]`],
    [`url: 'https://example.com/a', other: "x"`],
    ["glob: `../src/**/*.stories.tsx`, x: 1"],
    [`escaped: "a\\"//b"`],
  ])("keeps comment markers inside strings in `%s`", (code) => {
    expect(stripComments(code)).toBe(code);
  });
});
