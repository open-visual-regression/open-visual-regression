import { describe, expect, it, render, screen } from "@/test-utils";

import { NoBuildsSection } from "../NoBuildsSection";

describe("NoBuildsSection", () => {
  it("should onboard the user with the cli command that uploads a first build to the project", () => {
    render(<NoBuildsSection projectId="project-1" />);

    expect(screen.getByRole("heading", { name: "no builds yet" })).toBeVisible();
    expect(screen.getByText(/ovr upload storybook/)).toHaveTextContent("--project project-1");
  });
});
