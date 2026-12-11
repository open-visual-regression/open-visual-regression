import { describe, expect, it } from "@/test-utils";

import { getStorybookPath, getStorybookStoryPath, hasHostedStorybook } from "../storage";

describe("storage", () => {
  const build = { id: "build-1", project: { id: "project-1" } };

  describe("getStorybookPath", () => {
    it("should link to the build's own storybook when it isn't the baseline", () => {
      expect(getStorybookPath(build, "build-2")).toBe("/api/storybook/build-1/index.html");
    });

    it("should link to the build's own storybook when the project has no baseline", () => {
      expect(getStorybookPath(build, null)).toBe("/api/storybook/build-1/index.html");
    });

    it("should link to the stable baseline storybook when the build is the baseline", () => {
      expect(getStorybookPath(build, "build-1")).toBe(
        "/api/baseline/project-1/storybook/index.html",
      );
    });
  });

  describe("getStorybookStoryPath", () => {
    it("should deep-link to the story within the build's storybook bundle", () => {
      expect(getStorybookStoryPath(build, null, "ui-button--primary")).toBe(
        "/api/storybook/build-1/index.html?path=/story/ui-button--primary",
      );
    });

    it("should deep-link to the story within the stable baseline storybook", () => {
      expect(getStorybookStoryPath(build, "build-1", "ui-button--primary")).toBe(
        "/api/baseline/project-1/storybook/index.html?path=/story/ui-button--primary",
      );
    });

    it("should encode story ids with url-unsafe characters", () => {
      expect(getStorybookStoryPath(build, null, "foo/bar baz")).toBe(
        "/api/storybook/build-1/index.html?path=/story/foo%2Fbar%20baz",
      );
    });
  });

  describe("hasHostedStorybook", () => {
    it("should be true for a finished storybook build", () => {
      expect(hasHostedStorybook({ buildType: "storybook", status: "unchanged" })).toBe(true);
    });

    it.each(["queued", "processing", "error"] as const)(
      "should be false while a storybook build is %s",
      (status) => {
        expect(hasHostedStorybook({ buildType: "storybook", status })).toBe(false);
      },
    );
  });
});
