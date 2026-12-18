import { describe, expect, it } from "vitest";

import {
  MAX_SUMMARY_LENGTH,
  renderBuildTable,
  renderCheckRunOutput,
  renderTitle,
} from "../adapters/githubCheckRunOutput";
import type { BuildSummary } from "../checkSummary";
import type { PublishRequest } from "../publisher";

const build: BuildSummary = {
  projectName: "web",
  status: { state: "pending", description: "visual changes need review" },
  totals: { total: 12, changed: 4, errors: 1 },
  url: "https://ovr.example.com/projects/p/builds/b",
};

const request: PublishRequest = {
  sha: "abc123",
  state: "pending",
  context: "ovr/visual-review",
  description: "visual changes need review",
  targetUrl: build.url,
};

describe("renderCheckRunOutput", () => {
  it("repeats the description when there's no summary", () => {
    expect(renderCheckRunOutput(request)).toEqual({
      title: "visual changes need review",
      summary: "visual changes need review",
    });
  });

  it("falls back to the link alone when the table is too long for GitHub", () => {
    const builds = Array.from({ length: 1_000 }, () => ({
      ...build,
      projectName: "x".repeat(100),
    }));
    const { summary } = renderCheckRunOutput({
      ...request,
      summary: { url: build.url, totals: build.totals, builds },
    });

    expect(summary.length).toBeLessThanOrEqual(MAX_SUMMARY_LENGTH);
    expect(summary).toBe(`### [View in Open Visual Regression](${build.url})`);
  });
});

describe("renderBuildTable", () => {
  it("escapes project names that would break the table", () => {
    const table = renderBuildTable([{ ...build, projectName: "a|b *c*" }]);
    expect(table).toContain("| a\\|b \\*c\\* |");
  });

  it.each([
    ["success", "✅"],
    ["failure", "❌"],
    ["error", "⚠️"],
    ["skipped", "⏭️"],
  ] as const)("marks %s builds with %s", (state, icon) => {
    const table = renderBuildTable([{ ...build, status: { state, description: "status" } }]);
    expect(table).toContain(`| ${icon} Status |`);
  });
});

describe("renderTitle", () => {
  it("adds how many snapshots changed", () => {
    expect(renderTitle(build.status, { total: 1_200, changed: 3, errors: 0 })).toBe(
      "Visual changes need review: 3 of 1,200 snapshots changed",
    );
  });

  it("is the status alone when nothing changed", () => {
    const status = { state: "success" as const, description: "no visible changes" };
    expect(renderTitle(status, { total: 12, changed: 0, errors: 0 })).toBe("No visible changes");
  });
});
