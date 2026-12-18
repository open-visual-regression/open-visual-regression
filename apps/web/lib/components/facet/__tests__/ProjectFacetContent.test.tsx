import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { orpc } from "@/lib/orpc/client";
import { describe, expect, it, render, screen, waitForElementToBeRemoved } from "@/test-utils";

import { ProjectFacetContent } from "../ProjectFacetContent";

const WEB_APP = mocks.project.generateProject({ name: "Web App" });
const DESIGN_SYSTEM = mocks.project.generateProject({ name: "Design System" });

const renderComponent = (selected: string[] = []) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(
    orpc.projects.list.queryKey({ input: { search: undefined, limit: 100 } }),
    { projects: [WEB_APP], nextCursor: null },
  );
  queryClient.setQueryData(
    orpc.projects.list.queryKey({ input: { search: "design", limit: 100 } }),
    { projects: [DESIGN_SYSTEM], nextCursor: null },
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
