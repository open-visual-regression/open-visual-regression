import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { notFound } from "next/navigation";
import { vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { auth } from "@/lib/auth/auth";
import { orpcServerClient } from "@/lib/orpc/server";
import { describe, expect, it, render, screen } from "@/test-utils";

import SettingsUsersPage, { type SettingsUsersPageProps } from "../page";

vi.mock("next/headers");
vi.mock("next/server");
vi.mock("next/navigation");
vi.mock("@/lib/auth/auth");
vi.mock("@ovr/db/client", () => ({
  dbClient: { organizations: { isMember: () => Promise.resolve(true) } },
}));
vi.mock("@/lib/router");
vi.mock("@/lib/orpc/server");

const mockGetSession = vi.mocked(auth.api.getSession);
const mockListUsers = vi.mocked(orpcServerClient.users.list);
const mockNotFound = vi.mocked(notFound);

const pageProps: SettingsUsersPageProps = {
  searchParams: Promise.resolve({}),
};

const renderPage = async (props: SettingsUsersPageProps = pageProps) =>
  render(await SettingsUsersPage(props), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    ),
  });

describe("SettingsUsersPage", () => {
  it("should show the users table for admins", async () => {
    const users = [
      mocks.user.generateUser({ name: "ari shapiro" }),
      mocks.user.generateUser({ name: "sam chen" }),
    ];
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });
    mockListUsers.mockResolvedValue({ users, total: users.length, nextCursor: null });

    await renderPage();

    expect(screen.getByRole("heading", { name: /users/i })).toBeVisible();
    expect(screen.getByRole("cell", { name: "ari shapiro" })).toBeVisible();
    expect(screen.getByRole("cell", { name: "sam chen" })).toBeVisible();
  });

  it("should pass the search query through to the users list", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });
    mockListUsers.mockResolvedValue({ users: [], total: 0, nextCursor: null });

    await renderPage({ searchParams: Promise.resolve({ search: "ari" }) });

    expect(mockListUsers).toHaveBeenCalledWith(
      { search: "ari", limit: 50, cursor: undefined },
      expect.anything(),
    );
  });

  it("should show a not found page for non-admins", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "reviewer" }),
      session: mocks.session.generateSession(),
    });

    await renderPage();

    expect(mockNotFound).toHaveBeenCalled();
  });

  it("should show an error page when the session cannot be retrieved", async () => {
    mockGetSession.mockRejectedValue(new Error("DB connection failed"));

    await expect(SettingsUsersPage(pageProps)).rejects.toThrow();
  });
});
