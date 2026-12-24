import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";

import { type UserSchema } from "@ovr/api/contracts/users";
import { mocks } from "@ovr/mocks";

import { orpc } from "@/lib/orpc/client";
import { usersListInfiniteOptions } from "@/lib/orpc/users-query";
import { serverClient } from "@/lib/router";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { UsersSection } from "../UsersSection";

vi.mock("@/lib/router");
vi.mock("next/navigation");

const mockRemove = vi.mocked(serverClient.users.remove);

const CURRENT_USER_ID = "current-user-id";

const renderSection = (
  users: UserSchema[],
  props: Partial<React.ComponentProps<typeof UsersSection>> = {},
) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

  const options = usersListInfiniteOptions({ search: props.search });
  queryClient.setQueryData(orpc.users.list.infiniteKey(options), {
    pages: [{ users, total: users.length, nextCursor: null }],
    pageParams: [options.initialPageParam],
  });

  const result = render(<UsersSection currentUserId={CURRENT_USER_ID} {...props} />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });

  return { ...result, queryClient };
};

describe("UsersSection", () => {
  it("should show a search field for users", () => {
    renderSection([]);

    expect(screen.getByLabelText("search users")).toBeVisible();
  });

  it("should show an empty state when there are no users", () => {
    renderSection([]);

    expect(screen.getByRole("cell", { name: "no users found" })).toBeVisible();
  });

  it("should show a search-specific empty state when a search has no results", () => {
    renderSection([], { search: "ari" });

    expect(screen.getByRole("cell", { name: 'no users found matching "ari"' })).toBeVisible();
  });

  it("should render a row for each user", () => {
    const admin = mocks.user.generateUser({ name: "ari shapiro", role: "admin" });
    const user = mocks.user.generateUser({ name: "sam chen", role: "reviewer" });
    renderSection([admin, user]);

    expect(screen.getByRole("cell", { name: admin.name })).toBeVisible();
    expect(screen.getByRole("cell", { name: user.name })).toBeVisible();
  });

  it("should show the role for each user", () => {
    const admin = mocks.user.generateUser({ name: "ari shapiro", role: "admin" });
    const reviewer = mocks.user.generateUser({ name: "sam chen", role: "reviewer" });
    renderSection([admin, reviewer]);

    expect(screen.getByRole("button", { name: "change role for ari shapiro" })).toHaveTextContent(
      "admin",
    );
    expect(screen.getByRole("button", { name: "change role for sam chen" })).toHaveTextContent(
      "reviewer",
    );
  });

  it("should not allow managing users when the identity provider manages them", () => {
    const reviewer = mocks.user.generateUser({ name: "sam chen", role: "reviewer" });
    renderSection([reviewer], { readOnly: true });

    expect(screen.queryByRole("button", { name: /invite user/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "select sam chen" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "change role for sam chen" })).toBeDisabled();
  });

  it("should allow selecting an invitation when the identity provider manages users", () => {
    const invited = mocks.user.generateUser({ name: "kira vance", status: "invited" });
    renderSection([invited], { readOnly: true });

    expect(screen.getByRole("checkbox", { name: "select kira vance" })).toBeVisible();
  });

  it("should treat a null role as a reviewer", () => {
    const user = mocks.user.generateUser({ name: "sam chen", role: null });
    renderSection([user]);

    expect(screen.getByRole("button", { name: "change role for sam chen" })).toHaveTextContent(
      "reviewer",
    );
  });

  it("should render an enabled role switcher for other active users", () => {
    const user = mocks.user.generateUser({ name: "sam chen", status: "active" });
    renderSection([user]);

    expect(screen.getByRole("button", { name: "change role for sam chen" })).toBeEnabled();
  });

  it("should render a disabled role switcher for your own row", () => {
    const admin = mocks.user.generateUser({ name: "ari shapiro", role: "admin", status: "active" });
    renderSection([admin], { currentUserId: admin.id });

    expect(screen.getByRole("button", { name: `change role for ${admin.name}` })).toBeDisabled();
  });

  it("should render a disabled role switcher for invited users", () => {
    const invited = mocks.user.generateUser({ name: "kira vance", status: "invited" });
    renderSection([invited]);

    expect(screen.getByRole("button", { name: `change role for ${invited.name}` })).toBeDisabled();
  });

  it("should render a disabled role switcher for deactivated users", () => {
    const user = mocks.user.generateUser({ name: "sam chen", status: "deactivated" });
    renderSection([user]);

    expect(screen.getByRole("button", { name: "change role for sam chen" })).toBeDisabled();
  });

  it("should show an active status badge for active users", () => {
    const user = mocks.user.generateUser({ status: "active" });
    renderSection([user]);

    expect(screen.getByRole("cell", { name: "active" })).toBeVisible();
  });

  it("should show a deactivated status badge for deactivated users", () => {
    const user = mocks.user.generateUser({ status: "deactivated" });
    renderSection([user]);

    expect(screen.getByRole("cell", { name: "deactivated" })).toBeVisible();
  });

  it("should show an invited status badge for invited users", () => {
    const user = mocks.user.generateUser({ status: "invited" });
    renderSection([user]);

    expect(screen.getByRole("cell", { name: "invited" })).toBeVisible();
  });

  it("should not show a copy invite button for active users", () => {
    const user = mocks.user.generateUser({ status: "active" });
    renderSection([user]);

    expect(screen.queryByRole("button", { name: /copy invite/i })).not.toBeInTheDocument();
  });

  it("should copy the invitation link to clipboard when clicked", async ({ user }) => {
    const invitationUrl = "http://localhost:3000/invitations/test-invitation-id";
    const invitedUser = mocks.user.generateUser({ status: "invited", invitationUrl });
    renderSection([invitedUser]);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    await user.click(screen.getByRole("button", { name: /copy invite/i }));

    expect(writeText).toHaveBeenCalledWith(invitationUrl);
    expect(await screen.findByRole("button", { name: /^copied$/i })).toBeVisible();
  });

  it("should not allow selecting your own row", () => {
    const admin = mocks.user.generateUser({ name: "ari shapiro" });
    const user = mocks.user.generateUser({ name: "sam chen" });
    renderSection([admin, user], { currentUserId: admin.id });

    expect(
      screen.queryByRole("checkbox", { name: `select ${admin.name}` }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: `select ${user.name}` })).toBeVisible();
  });

  it("should remove selected users when confirmed", async ({ user }) => {
    mockRemove.mockResolvedValue([null, undefined]);
    const activeUser = mocks.user.generateUser({ name: "sam chen", status: "active" });
    const { queryClient } = renderSection([activeUser]);
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue();

    await user.click(screen.getByRole("checkbox", { name: `select ${activeUser.name}` }));
    expect(screen.getByText("1 user selected")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^remove$/i }));
    expect(await screen.findByRole("alertdialog", { name: /remove 1 user\?/i })).toBeVisible();

    await user.click(screen.getByRole("button", { name: /^remove$/i }));

    expect(mockRemove).toHaveBeenCalledWith({
      users: [{ status: "active", email: activeUser.email }],
    });
    await waitFor(() =>
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: orpc.users.key() }),
    );
    await waitFor(() => expect(screen.queryByText("1 user selected")).not.toBeInTheDocument());
  });
});
