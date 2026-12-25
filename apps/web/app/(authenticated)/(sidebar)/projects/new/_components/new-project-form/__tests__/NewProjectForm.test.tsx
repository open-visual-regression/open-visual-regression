import { vi } from "vitest";

import { serverClient } from "@/lib/router";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { NewProjectForm } from "../NewProjectForm";

vi.mock("next/navigation");
vi.mock("@/lib/router");

const mockAdd = vi.mocked(serverClient.projects.add);

describe("NewProjectForm", () => {
  it("should submit the values entered in the labelled fields", async ({ user }) => {
    mockAdd.mockResolvedValue([null, { projectId: "project-id" }]);
    render(<NewProjectForm />);

    await user.type(screen.getByRole("textbox", { name: "name" }), "Design System");
    await user.type(screen.getByRole("textbox", { name: "description" }), "Shared components");
    await user.clear(screen.getByRole("textbox", { name: "git main branch" }));
    await user.type(screen.getByRole("textbox", { name: "git main branch" }), "develop");
    await user.click(screen.getByRole("button", { name: /create project/i }));

    await waitFor(() =>
      expect(mockAdd).toHaveBeenCalledWith({
        projectName: "Design System",
        projectDescription: "Shared components",
        gitMainBranch: "develop",
      }),
    );
  });
});
