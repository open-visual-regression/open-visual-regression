import { describe, expect, it } from "vitest";

import { getCodeTokens } from "../codeTokens";

describe("getCodeTokens", () => {
  it("should give each token on a line its tone", async () => {
    const tokens = await getCodeTokens(
      "src/Button.stories.tsx",
      `// The default\nexport const size = "large";`,
    );

    expect(tokens).toEqual([
      [{ content: "// The default", tone: "comment" }],
      expect.arrayContaining([
        { content: "export", tone: "keyword" },
        { content: `"large"`, tone: "string" },
      ]),
    ]);
  });

  it("should return null for a file type it doesn't know", async () => {
    expect(await getCodeTokens("src/Button.stories.mdx", "# Button")).toBeNull();
  });
});
