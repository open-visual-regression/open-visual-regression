import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";

import { orpc } from "@/lib/orpc/client";
import { describe, expect, it, render, screen, waitForElementToBeRemoved } from "@/test-utils";

import { ProjectFacetContent } from "../ProjectFacetContent";

const WEB_APP = { id: "018f0000-0000-7000-8000-000000000001", name: "Web App" };
const DESIGN_SYSTEM = { id: "018f0000-0000-7000-8000-000000000002", name: "Design System" };

const toProject = ({ id, name }: { id: string; name: string }) => ({
  id,
  name,
  description: null,
  gitMainBranch: "main",
  retentionDays: 90,
  requiredReviewerCount: 1,
  reloadBetweenSnapshots: false,
  combinedStatusCheck: false,
  totalBuildsCount: 0,
  creator: null,
  createdAt: "2026-01-01T00:00:00.000Z",
});

const renderComponent = (selected: string[] = []) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(
    orpc.projects.list.queryKey({ input: { search: undefined, limit: 100 } }),
    { projects: [toProject(WEB_APP)], nextCursor: null },
  );
  queryClient.setQueryData(
    orpc.projects.list.queryKey({ input: { search: "design", limit: 100 } }),
    { projects: [toProject(DESIGN_SYSTEM)], nextCursor: null },
  );

  return render(
    <ProjectFacetContent
      options={[{ value: WEB_APP.id, label: WEB_APP.name }]}
      selected={selected}
      onApply={vi.fn()}
      onClear={vi.fn()}
    />,
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    },
  );
};

describe("ProjectFacetContent", () => {
  it("should search projects against the server, beyond the ones the page loaded", async ({
    user,
  }) => {
    renderComponent();

    expect(screen.getByRole("checkbox", { name: "Web App" })).toBeVisible();

    await user.type(screen.getByRole("textbox", { name: "search options" }), "design");

    await waitForElementToBeRemoved(() => screen.queryByRole("checkbox", { name: "Web App" }));
    expect(screen.getByRole("checkbox", { name: "Design System" })).toBeVisible();
  });

  it("should keep a selected project pinned by name when the search doesn't match it", async ({
    user,
  }) => {
    renderComponent([WEB_APP.id]);

    await user.type(screen.getByRole("textbox", { name: "search options" }), "design");

    expect(await screen.findByRole("checkbox", { name: "Design System" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Web App" })).toBeChecked();
  });
});
