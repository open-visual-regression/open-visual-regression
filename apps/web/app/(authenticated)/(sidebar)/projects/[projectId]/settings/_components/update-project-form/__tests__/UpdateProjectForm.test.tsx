import { vi } from "vitest";

import { Toaster } from "@ovr/ui/components/sonner";

import { serverClient } from "@/lib/router";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { UpdateProjectForm, type UpdateProjectFormProps } from "../UpdateProjectForm";

vi.mock("@/lib/router");

const mockUpdate = vi.mocked(serverClient.projects.update);

const PROJECT: UpdateProjectFormProps["project"] = {
  id: "project-id",
  name: "Test Project",
  description: "A test project",
  gitMainBranch: "main",
  retentionDays: 90,
  requiredReviewerCount: 1,
  reloadBetweenSnapshots: true,
  combinedStatusCheck: false,
  diffHighlight: "exact",
};

const renderComponent = (overrides: Partial<UpdateProjectFormProps["project"]> = {}) =>
  render(
    <>
      <UpdateProjectForm project={{ ...PROJECT, ...overrides }} />
      <Toaster />
    </>,
  );

describe("UpdateProjectForm", () => {
  it("should render the project's current settings", () => {
    renderComponent();

    expect(screen.getByLabelText(/^name$/i)).toHaveValue(PROJECT.name);
    expect(screen.getByLabelText(/required reviewers/i)).toHaveValue(PROJECT.requiredReviewerCount);
    expect(screen.getByRole("switch", { name: /reload page between screenshots/i })).toBeChecked();
  });

  it("should describe the reload between screenshots", () => {
    renderComponent();

    expect(
      screen.getByRole("switch", { name: /reload page between screenshots/i }),
    ).toHaveAccessibleDescription("isolates one snapshot's state from others");
  });

  it("should show a validation error when required reviewers is less than 1", async ({ user }) => {
    renderComponent();

    await user.clear(screen.getByLabelText(/required reviewers/i));
    await user.type(screen.getByLabelText(/required reviewers/i), "0");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("required reviewer count must be at least 1")).toBeVisible();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("should submit the updated required reviewer count", async ({ user }) => {
    mockUpdate.mockResolvedValue([null, undefined]);
    renderComponent();

    await user.clear(screen.getByLabelText(/required reviewers/i));
    await user.type(screen.getByLabelText(/required reviewers/i), "3");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({
        id: PROJECT.id,
        patch: expect.objectContaining({ requiredReviewerCount: 3 }),
      }),
    );
    expect(await screen.findByText("settings saved")).toBeVisible();
  });

  it("should submit turning off the reload between screenshots", async ({ user }) => {
    mockUpdate.mockResolvedValue([null, undefined]);
    renderComponent();

    await user.click(screen.getByRole("switch", { name: /reload page between screenshots/i }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({
        id: PROJECT.id,
        patch: expect.objectContaining({ reloadBetweenSnapshots: false }),
      }),
    );
  });

  it("should name the combined status check", () => {
    renderComponent();

    expect(screen.getByRole("switch", { name: "combined status check" })).not.toBeChecked();
    expect(
      screen.getByRole("switch", { name: "combined status check" }),
    ).toHaveAccessibleDescription(
      "reports to “Open Visual Regression” instead of this project's own check",
    );
  });

  it("should save the project onto the combined status check", async ({ user }) => {
    mockUpdate.mockResolvedValue([null, undefined]);
    renderComponent();

    await user.click(screen.getByRole("switch", { name: "combined status check" }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({
        id: PROJECT.id,
        patch: expect.objectContaining({ combinedStatusCheck: true }),
      }),
    );
  });

  it("should show the project's diff highlight and what it does", () => {
    renderComponent({ diffHighlight: "smart" });

    expect(screen.getByRole("combobox", { name: "diff highlight" })).toHaveTextContent("smart");
    expect(screen.getByRole("combobox", { name: "diff highlight" })).toHaveAccessibleDescription(
      "highlights only the content that has changed, unless ovr.config or a story sets its own",
    );
  });

  it("should save the chosen diff highlight", async ({ user }) => {
    mockUpdate.mockResolvedValue([null, undefined]);
    renderComponent();

    await user.click(screen.getByRole("combobox", { name: "diff highlight" }));
    await user.click(await screen.findByRole("option", { name: "smart (beta)" }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({
        id: PROJECT.id,
        patch: expect.objectContaining({ diffHighlight: "smart" }),
      }),
    );
  });
});
