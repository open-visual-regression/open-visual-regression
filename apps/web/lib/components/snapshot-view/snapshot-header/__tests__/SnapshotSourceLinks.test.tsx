import { mocks } from "@ovr/mocks";

import { describe, expect, it, render, screen } from "@/test-utils";

import { SnapshotSourceLinks, type SnapshotSourceLinksProps } from "../SnapshotSourceLinks";

const projectId = "019edfc7-e040-7492-86b2-ccfdc00cf6e1";
const buildId = "019edfc7-e040-7492-86b2-ccfdc00cf6e0";

const snapshot: SnapshotSourceLinksProps["snapshot"] = {
  id: "019edfc7-e040-7492-86b2-ccfdc00cf6e2",
  project: { id: projectId, name: "Acme Web" },
};

describe("SnapshotSourceLinks", () => {
  it("should link to the snapshot's project", () => {
    render(<SnapshotSourceLinks snapshot={snapshot} build={mocks.build.generateBuild()} />);

    expect(screen.getByRole("link", { name: "Acme Web" })).toHaveAttribute(
      "href",
      `/projects/${projectId}`,
    );
  });

  it("should link to the snapshot in its build", () => {
    const build = mocks.build.generateBuild({ id: buildId, name: "Add empty state" });
    render(<SnapshotSourceLinks snapshot={snapshot} build={build} />);

    expect(screen.getByRole("link", { name: "Add empty state" })).toHaveAttribute(
      "href",
      `/projects/${projectId}/builds/${buildId}/snapshots/${snapshot.id}`,
    );
  });

  it("should show the commit when the build has no name", () => {
    const build = mocks.build.generateBuild({ name: null, commitSha: "a1b2c3d4e5f6a7b8c9d0" });
    render(<SnapshotSourceLinks snapshot={snapshot} build={build} />);

    expect(screen.getByRole("link", { name: "a1b2c3d" })).toBeVisible();
  });
});
