import { useParams } from "next/navigation";
import { vi } from "vitest";

import { describe, expect, it, render, screen } from "@/test-utils";

import { BuildNotFound } from "../BuildNotFound";

vi.mock("next/navigation");

vi.mocked(useParams).mockReturnValue({ projectId: "project-1" });

describe("BuildNotFound", () => {
  it("should explain that a missing build may have been deleted for retention", () => {
    render(<BuildNotFound resource="build" />);

    expect(screen.getByRole("heading", { name: "build not found" })).toBeVisible();
    expect(
      screen.getByText(
        "it may have been deleted after the project's retention period. upload a new build to replace it.",
      ),
    ).toBeVisible();
  });

  it("should explain that a missing snapshot's build may have been deleted for retention", () => {
    render(<BuildNotFound resource="snapshot" />);

    expect(screen.getByRole("heading", { name: "snapshot not found" })).toBeVisible();
    expect(
      screen.getByText(
        "its build may have been deleted after the project's retention period. upload a new build to replace it.",
      ),
    ).toBeVisible();
  });

  it("should link back to the project's builds", () => {
    render(<BuildNotFound resource="build" />);

    expect(screen.getByRole("link", { name: "view project builds" })).toHaveAttribute(
      "href",
      "/projects/project-1",
    );
  });
});
