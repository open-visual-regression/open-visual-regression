import { vi } from "vitest";

import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { SnapshotCarousel } from "../SnapshotCarousel";

type Item = { id: string; name: string };

type RenderOptions = {
  items?: Item[];
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
};

const ITEMS: Item[] = [
  { id: "1", name: "home-page" },
  { id: "2", name: "checkout-page" },
];

const renderCarousel = ({
  items = ITEMS,
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
}: RenderOptions = {}) =>
  render(
    <SnapshotCarousel
      heading="flaky snapshots"
      items={items}
      getKey={(item) => item.id}
      renderItem={(item) => <a href={`/items/${item.id}`}>{item.name}</a>}
      emptyMessage="no flaky snapshots"
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
      onLoadMore={onLoadMore}
    />,
  );

describe("SnapshotCarousel", () => {
  it("should render every item under the heading", () => {
    renderCarousel();

    const carousel = screen.getByRole("region", { name: "flaky snapshots" });
    expect(carousel).toContainElement(screen.getByRole("link", { name: "home-page" }));
    expect(carousel).toContainElement(screen.getByRole("link", { name: "checkout-page" }));
  });

  it("should label the page buttons with the heading", () => {
    renderCarousel();

    expect(screen.getByRole("button", { name: "previous flaky snapshots" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "next flaky snapshots" })).toBeVisible();
  });

  it("should show the empty message when there are no items", () => {
    renderCarousel({ items: [] });

    expect(screen.getByRole("heading", { name: "flaky snapshots" })).toBeVisible();
    expect(screen.getByText("no flaky snapshots")).toBeVisible();
    expect(screen.queryByRole("button", { name: "next flaky snapshots" })).not.toBeInTheDocument();
  });

  it("should load the next page when the last loaded page comes into view", async () => {
    const onLoadMore = vi.fn();

    renderCarousel({ hasNextPage: true, onLoadMore });

    await waitFor(() => expect(onLoadMore).toHaveBeenCalled());
  });

  it("should wait for the page that is loading before loading another", () => {
    const onLoadMore = vi.fn();

    renderCarousel({ hasNextPage: true, isFetchingNextPage: true, onLoadMore });

    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it("should stop loading once every page is loaded", () => {
    const onLoadMore = vi.fn();

    renderCarousel({ onLoadMore });

    expect(onLoadMore).not.toHaveBeenCalled();
  });
});
