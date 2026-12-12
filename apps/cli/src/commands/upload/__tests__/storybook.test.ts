import { describe, expect, it } from "vitest";

import { MAX_AFFECTED_REASON_LENGTH } from "@ovr/api/contracts/builds";

import { createStorybookCommand, toAffectedFields } from "../storybook";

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

describe("toAffectedFields", () => {
  it("says --only-affected wasn't used", () => {
    expect(toAffectedFields(undefined)).toEqual({ affectedMode: "disabled" });
  });

  it("sends the reason and the file when every story is captured", () => {
    expect(
      toAffectedFields({
        unaffectedTargetIds: [],
        mode: "all",
        reason: "build configuration changed (vite.config.ts)",
        trigger: "vite.config.ts",
      }),
    ).toEqual({
      affectedMode: "all",
      affectedReason: "build configuration changed (vite.config.ts)",
      affectedTrigger: "vite.config.ts",
    });
  });

  it("sends only the mode for a subset", () => {
    expect(toAffectedFields({ unaffectedTargetIds: ["a--b"], mode: "subset" })).toEqual({
      affectedMode: "subset",
    });
  });

  it("shortens a reason the server would refuse", () => {
    const { affectedReason } = toAffectedFields({
      unaffectedTargetIds: [],
      mode: "all",
      reason: `${"a.ts <- ".repeat(1000)}preview.tsx is loaded by vite-app.js`,
    });

    expect(affectedReason).toHaveLength(MAX_AFFECTED_REASON_LENGTH);
    expect(affectedReason!.endsWith("…")).toBe(true);
  });
});
