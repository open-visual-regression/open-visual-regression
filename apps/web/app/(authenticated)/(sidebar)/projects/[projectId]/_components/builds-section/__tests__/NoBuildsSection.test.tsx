import { describe, expect, it, render, screen } from "@/test-utils";

import { NoBuildsSection } from "../NoBuildsSection";

const PROJECT_ID = "01900000-0000-7000-8000-000000000099";

describe("NoBuildsSection", () => {
  it("should onboard the user with the cli command that uploads a first build", () => {
    render(<NoBuildsSection projectId={PROJECT_ID} />);

    expect(screen.getByRole("heading", { name: "no builds yet" })).toBeVisible();
    expect(screen.getByText(/ovr upload storybook/)).toHaveTextContent(`--project ${PROJECT_ID}`);
  });
});
