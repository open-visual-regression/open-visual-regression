import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { mockAllIsIntersecting } from "react-intersection-observer/test-utils";
import { vi } from "vitest";

import { type UserSchema } from "@ovr/api/contracts/users";
import { mocks } from "@ovr/mocks";

import { act, describe, expect, it, render, screen } from "@/test-utils";

import { UsersTable } from "../UsersTable";

vi.mock("@/lib/router");
vi.mock("next/navigation");

const noop = () => {};

const CURRENT_USER_ID = "current-user-id";

const renderTable = (
  data: UserSchema[],
  props: Partial<React.ComponentProps<typeof UsersTable>> = {},
) =>
  render(
    <UsersTable
      data={data}
      currentUserId={CURRENT_USER_ID}
      hasNextPage={false}
      isFetchingNextPage={false}
      onLoadMore={noop}
      {...props}
    />,
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
      ),
    },
  );

describe("UsersTable", () => {
  it("should load and append more users when the user scrolls to the bottom", () => {
    const firstPage = mocks.user.generateUser({ name: "first page user" });
    const secondPage = mocks.user.generateUser({ name: "second page user" });
    const onLoadMore = vi.fn();

    const { rerender } = renderTable([firstPage], { hasNextPage: true, onLoadMore });
    expect(screen.queryByRole("cell", { name: "second page user" })).toBeNull();

    act(() => mockAllIsIntersecting(true));
    expect(onLoadMore).toHaveBeenCalledOnce();

    rerender(
      <UsersTable
        data={[firstPage, secondPage]}
        currentUserId={CURRENT_USER_ID}
        hasNextPage={false}
        isFetchingNextPage={false}
        onLoadMore={onLoadMore}
      />,
    );

    expect(screen.getByRole("cell", { name: "first page user" })).toBeVisible();
    expect(screen.getByRole("cell", { name: "second page user" })).toBeVisible();
  });

  it("should not load more users while a page is already loading", () => {
    const onLoadMore = vi.fn();
    renderTable([mocks.user.generateUser()], {
      hasNextPage: true,
      isFetchingNextPage: true,
      onLoadMore,
    });

    act(() => mockAllIsIntersecting(true));

    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("should not load more users once the last page has been reached", () => {
    const onLoadMore = vi.fn();
    renderTable([mocks.user.generateUser()], { hasNextPage: false, onLoadMore });

    act(() => mockAllIsIntersecting(true));

    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("should keep users selected on earlier pages when more users load", async ({ user }) => {
    const firstPage = mocks.user.generateUser({ name: "first page user" });
    const secondPage = mocks.user.generateUser({ name: "second page user" });

    const { rerender } = renderTable([firstPage], { hasNextPage: true });
    await user.click(screen.getByRole("checkbox", { name: "select first page user" }));

    rerender(
      <UsersTable
        data={[firstPage, secondPage]}
        currentUserId={CURRENT_USER_ID}
        hasNextPage={false}
        isFetchingNextPage={false}
        onLoadMore={noop}
      />,
    );

    expect(screen.getByRole("checkbox", { name: "select first page user" })).toBeChecked();
    expect(screen.getByText("1 user selected")).toBeVisible();
  });

  it("should show a user's full name and email on hover when they are cut off", () => {
    const email = "a-very-long-mailbox-name@an-even-longer-subdomain.example.com";
    renderTable([mocks.user.generateUser({ name: email, email, status: "invited" })]);

    for (const cell of screen.getAllByRole("cell", { name: email })) {
      expect(cell.firstElementChild).toHaveAttribute("title", email);
    }
  });
});
