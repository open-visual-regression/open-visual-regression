import { describe, expect, it } from "vitest";

import { resolveProject } from "../config";

const PROJECT_ID = "01a23312-09a6-757b-b249-e54858a3c468";

describe("resolveProject", () => {
  it("requires a project, saying where to set it", () => {
    expect(() => resolveProject(undefined)).toThrow(
      "No project to upload to. Set `project` in ovr.config or pass --project",
    );
  });

  it("reads ovr.config's project", () => {
    expect(resolveProject({ project: PROJECT_ID })).toBe(PROJECT_ID);
  });

  it("prefers --project", () => {
    const other = "01a23312-0a12-715b-b9d3-d79082481a57";
    expect(resolveProject({ project: PROJECT_ID }, other)).toBe(other);
  });

  it("reads ovr.config's project when --project is empty", () => {
    expect(resolveProject({ project: PROJECT_ID }, "")).toBe(PROJECT_ID);
  });

  it("requires a project when --project is empty and ovr.config has none", () => {
    expect(() => resolveProject(undefined, "")).toThrow("No project to upload to.");
  });

  it("rejects a project name, saying where to find the ID", () => {
    expect(() => resolveProject({ project: "Web app" })).toThrow(
      `"Web app" isn't a project ID. Copy it from the project's URL in OVR, e.g. /projects/<project-id>.`,
    );
  });
});
