import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { orpc } from "@/lib/orpc/client";
import { mockHandlers } from "@/lib/testing/mockHandlers";
import { createORPCError } from "@/lib/testing/orpc";
import { describe, expect, it, render, screen } from "@/test-utils";

import { NavigationBarBreadcrumbContainer } from "../NavigationBarBreadcrumbContainer";

vi.mock("next/navigation");

const renderBreadcrumb = (pathname: string, queryClient = new QueryClient()) => {
  vi.mocked(usePathname).mockReturnValue(pathname);

  return render(
    <QueryClientProvider client={queryClient}>
      <NavigationBarBreadcrumbContainer />
    </QueryClientProvider>,
  );
};

describe("NavigationBarBreadcrumbContainer", () => {
  it("should render the overview breadcrumb at the root path", () => {
    renderBreadcrumb("/");

    expect(screen.getByText("overview")).toBeVisible();
  });

  it("should resolve the project and build names from the query cache", () => {
    const project = mocks.project.generateProject({ name: "D's Construction" });
    const build = mocks.build.generateBuild({
      name: "feat: add login",
      commitSha: "0123456789abcdef0123456789abcdef01234567",
    });
    const queryClient = new QueryClient();
    queryClient.setQueryData(orpc.projects.getOne.queryKey({ input: { projectId: project.id } }), {
      project,
    });
    queryClient.setQueryData(orpc.builds.getOne.queryKey({ input: { buildId: build.id } }), {
      build,
    });

    renderBreadcrumb(`/projects/${project.id}/builds/${build.id}`, queryClient);

    expect(screen.getByRole("link", { name: "D's Construction" })).toHaveAttribute(
      "href",
      `/projects/${project.id}`,
    );
    expect(screen.getByRole("link", { name: "0123456" })).toHaveAttribute(
      "href",
      "/commits/0123456789abcdef0123456789abcdef01234567",
    );
    expect(screen.getByText("feat: add login")).toBeVisible();
  });

  it("should link the commit from a snapshot page", () => {
    const projectId = "018f0000-0000-7000-8000-000000000001";
    const snapshotId = "018f0000-0000-7000-8000-000000000003";
    const build = mocks.build.generateBuild({
      commitSha: "fedcba9876543210fedcba9876543210fedcba98",
    });
    const queryClient = new QueryClient();
    queryClient.setQueryData(orpc.builds.getOne.queryKey({ input: { buildId: build.id } }), {
      build,
    });

    renderBreadcrumb(
      `/projects/${projectId}/builds/${build.id}/snapshots/${snapshotId}`,
      queryClient,
    );

    expect(screen.getByRole("link", { name: "fedcba9" })).toHaveAttribute(
      "href",
      "/commits/fedcba9876543210fedcba9876543210fedcba98",
    );
  });

  it("should leave out the commit when the build cannot be resolved", async () => {
    const projectId = "018f0000-0000-7000-8000-000000000001";
    const buildId = "018f0000-0000-7000-8000-000000000002";
    mockHandlers.mockGetProject({ error: createORPCError("NOT_FOUND", 404) });
    mockHandlers.mockGetBuild({ error: createORPCError("NOT_FOUND", 404) });

    renderBreadcrumb(`/projects/${projectId}/builds/${buildId}`);

    expect(await screen.findByText(buildId)).toBeVisible();
    expect(screen.queryByText("commit")).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("should show a placeholder while the project name is loading", () => {
    const projectId = "018f0000-0000-7000-8000-000000000001";
    mockHandlers.mockGetProject({ pending: true });

    renderBreadcrumb(`/projects/${projectId}`);

    expect(screen.getByRole("status", { name: "loading" })).toBeVisible();
  });

  it("should fall back to the raw id when the project cannot be resolved", async () => {
    const projectId = "018f0000-0000-7000-8000-000000000001";
    mockHandlers.mockGetProject({ error: createORPCError("NOT_FOUND", 404) });

    renderBreadcrumb(`/projects/${projectId}`);

    expect(await screen.findByText(projectId)).toBeVisible();
  });
});
