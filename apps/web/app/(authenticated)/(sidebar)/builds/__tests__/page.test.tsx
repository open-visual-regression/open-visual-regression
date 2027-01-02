import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { auth } from "@/lib/auth/auth";
import { orpcServerClient } from "@/lib/orpc/server";
import { describe, expect, it, render, screen } from "@/test-utils";

import BuildsPage from "../page";

vi.mock("next/headers");
vi.mock("next/navigation");
vi.mock("next/server");

vi.mock("@/lib/auth/auth");
vi.mock("@/lib/orpc/server");

const mockGetSession = vi.mocked(auth.api.getSession);
const listBuilds = vi.mocked(orpcServerClient.builds.list);
const listStatuses = vi.mocked(orpcServerClient.builds.listStatuses);
const listBranches = vi.mocked(orpcServerClient.builds.listBranches);
const listAuthors = vi.mocked(orpcServerClient.builds.listAuthors);
const listCommitShas = vi.mocked(orpcServerClient.builds.listCommitShas);
const listProjects = vi.mocked(orpcServerClient.projects.list);
const getProject = vi.mocked(orpcServerClient.projects.getOne);

const PROJECTS = [
  mocks.project.generateProject({ id: "018f0000-0000-7000-8000-000000000001", name: "Acme Web" }),
  mocks.project.generateProject({ id: "018f0000-0000-7000-8000-000000000002", name: "Acme Admin" }),
];

const renderPage = async (searchParams: Record<string, string | string[]> = {}) =>
  render(
    await BuildsPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve(searchParams),
    }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
      ),
    },
  );

describe("BuildsPage", () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser(),
      session: mocks.session.generateSession(),
    });
    listProjects.mockResolvedValue({ projects: PROJECTS, nextCursor: null });
    listStatuses.mockResolvedValue({ statuses: ["queued", "needs_review"] });
    listBranches.mockResolvedValue({ branches: ["main", "develop"] });
    listAuthors.mockResolvedValue({ authors: ["Jordan Lee", "Alex Kim"] });
    listCommitShas.mockResolvedValue({ commitShas: ["4f2a91e1234567890", "7c3b82f1234567890"] });
  });

  it("should list every project's builds, each linking to its own build page", async () => {
    const builds = [
      mocks.build.generateBuild({
        name: "acme web build",
        commitSha: "4f2a91e1234567890",
        project: { id: "018f0000-0000-7000-8000-000000000000", name: "Acme Web" },
      }),
      mocks.build.generateBuild({
        name: "acme admin build",
        commitSha: "7c3b82f1234567890",
        project: { id: "018f0000-0000-7000-8000-000000000001", name: "Acme Admin" },
      }),
    ];
    listBuilds.mockResolvedValue({ builds, total: builds.length, nextCursor: null });

    await renderPage();

    expect(screen.getByRole("heading", { name: "builds" })).toBeVisible();

    expect(screen.getByText("acme web build")).toBeVisible();
    expect(screen.getByText("acme admin build")).toBeVisible();
    expect(screen.getByText("Acme Web")).toBeVisible();
    expect(screen.getByText("Acme Admin")).toBeVisible();

    for (const build of builds) {
      expect(
        screen.getByRole("link", { name: new RegExp(build.commitSha.slice(0, 7)) }),
      ).toHaveAttribute("href", `/projects/${build.project.id}/builds/${build.id}`);
    }

    expect(listProjects).toHaveBeenCalledWith({ limit: 100 }, expect.anything());
    expect(listStatuses).toHaveBeenCalledWith({}, expect.anything());
    expect(listBranches).toHaveBeenCalledWith({ search: undefined }, expect.anything());
    expect(listAuthors).toHaveBeenCalledWith({ search: undefined }, expect.anything());
    expect(listCommitShas).toHaveBeenCalledWith({ search: undefined }, expect.anything());
  });

  it("should offer a project, status, branch, author and commit facet sourced from every project", async () => {
    listBuilds.mockResolvedValue({ builds: [], total: 0, nextCursor: null });

    await renderPage();

    expect(screen.getByRole("button", { name: /^project\s+any$/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^status\s+any$/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^branch\s+any$/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^author\s+any$/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^commit\s+any$/i })).toBeVisible();
  });

  it("should apply the filters from the url to the builds query and the facet triggers", async () => {
    listBuilds.mockResolvedValue({ builds: [], total: 0, nextCursor: null });

    await renderPage({
      status: "queued",
      branch: "main",
      author: "Jordan Lee",
      commit: "4f2a91e1234567890",
      search: "cart",
    });

    expect(screen.getByRole("button", { name: /^status\s+queued$/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^branch\s+main$/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^author\s+Jordan Lee$/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^commit\s+4f2a91e$/i })).toBeVisible();

    expect(listBuilds).toHaveBeenCalledWith(
      expect.objectContaining({
        statuses: ["queued"],
        branches: ["main"],
        authors: ["Jordan Lee"],
        commitShas: ["4f2a91e1234567890"],
        search: "cart",
      }),
      expect.anything(),
    );
  });

  it("should submit the search field back to the builds page", async () => {
    listBuilds.mockResolvedValue({ builds: [], total: 0, nextCursor: null });

    await renderPage();

    expect(screen.getByRole("search")).toHaveAttribute("action", "/builds");
  });

  it("should list every project in the project facet", async ({ user }) => {
    listBuilds.mockResolvedValue({ builds: [], total: 0, nextCursor: null });

    await renderPage();
    await user.click(screen.getByRole("button", { name: /^project\s+any$/i }));

    expect(await screen.findByRole("checkbox", { name: "Acme Web" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Acme Admin" })).toBeVisible();
  });

  it("should apply the project from the url to the builds query and the facet trigger", async () => {
    listBuilds.mockResolvedValue({ builds: [], total: 0, nextCursor: null });

    await renderPage({ project: PROJECTS[1]!.id });

    expect(screen.getByRole("button", { name: /^project\s+Acme Admin$/i })).toBeVisible();
    expect(listBuilds).toHaveBeenCalledWith(
      expect.objectContaining({ projectIds: [PROJECTS[1]!.id] }),
      expect.anything(),
    );
  });

  it("should name a project from the url that is outside the loaded projects on the facet trigger", async () => {
    const project = mocks.project.generateProject({
      id: "018f0000-0000-7000-8000-000000000003",
      name: "Acme Docs",
    });
    listBuilds.mockResolvedValue({ builds: [], total: 0, nextCursor: null });
    getProject.mockResolvedValue({ project });

    await renderPage({ project: project.id });

    expect(screen.getByRole("button", { name: /^project\s+Acme Docs$/i })).toBeVisible();
    expect(getProject).toHaveBeenCalledWith({ projectId: project.id });
  });

  it("should ignore a project in the url that is not a valid id", async () => {
    listBuilds.mockResolvedValue({ builds: [], total: 0, nextCursor: null });

    await renderPage({ project: "not-a-project" });

    expect(screen.getByRole("button", { name: /^project\s+any$/i })).toBeVisible();
    expect(listBuilds).toHaveBeenCalledWith(
      expect.objectContaining({ projectIds: [] }),
      expect.anything(),
    );
  });
});
