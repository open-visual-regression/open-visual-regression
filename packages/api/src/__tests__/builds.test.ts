import { describe, expect, test } from "vitest";

import { confirmUploadInputSchema, MAX_AFFECTED_REASON_LENGTH } from "../contracts/builds";

const upload = {
  buildId: "build-1",
  targets: [{ id: "button--primary", title: "Button", name: "Primary" }],
  viewports: [{ name: "desktop", browser: "chromium", viewportWidth: 1280 }],
};

describe("confirmUploadInputSchema", () => {
  test("should accept an upload without the affected fields, as older CLIs send it", () => {
    const parsed = confirmUploadInputSchema.parse(upload);

    expect(parsed).not.toHaveProperty("affectedMode");
  });

  test.each(["all", "subset", "disabled"] as const)("should accept the %s mode", (affectedMode) => {
    expect(confirmUploadInputSchema.parse({ ...upload, affectedMode })).toMatchObject({
      affectedMode,
    });
  });

  test("should keep the reason and the file that captured every story", () => {
    const parsed = confirmUploadInputSchema.parse({
      ...upload,
      affectedMode: "all",
      affectedReason: "build configuration changed (vite.config.ts)",
      affectedTrigger: "vite.config.ts",
    });

    expect(parsed).toMatchObject({
      affectedReason: "build configuration changed (vite.config.ts)",
      affectedTrigger: "vite.config.ts",
    });
  });

  test.each([
    ["an unknown mode", { affectedMode: "some" }],
    ["an empty reason", { affectedMode: "all", affectedReason: "" }],
    ["a reason that is too long", { affectedReason: "x".repeat(MAX_AFFECTED_REASON_LENGTH + 1) }],
  ])("should reject %s", (_, fields) => {
    expect(confirmUploadInputSchema.safeParse({ ...upload, ...fields }).success).toBe(false);
  });
});
