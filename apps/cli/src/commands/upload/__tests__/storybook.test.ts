import { describe, expect, it } from "vitest";

import { createStorybookCommand } from "../storybook";

describe("upload storybook", () => {
  it("should require a build name", async () => {
    const command = createStorybookCommand()
      .exitOverride()
      .configureOutput({ writeErr: () => {} });

    await expect(
      command.parseAsync(
        ["--dir", "storybook-static", "--branch", "main", "--commit", "a".repeat(40)],
        { from: "user" },
      ),
    ).rejects.toMatchObject({
      code: "commander.missingMandatoryOptionValue",
      message: "error: required option '--name <name>' not specified",
    });
  });
});
