import { ReadonlyURLSearchParams, useRouter, useSearchParams } from "next/navigation";
import { beforeEach, vi } from "vitest";

import { describe, expect, it, render, screen } from "@/test-utils";

import { SnapshotSortControl } from "../SnapshotSortControl";

vi.mock("next/navigation");

const mockPush = vi.mocked(useRouter)().push;

describe("SnapshotSortControl", () => {
  beforeEach(() => {
    vi.mocked(useSearchParams).mockReturnValue(new ReadonlyURLSearchParams());
  });

  it("should sort by status in ascending order when no sort is chosen", () => {
    render(<SnapshotSortControl />);

    expect(screen.getByRole("combobox", { name: "sort by status" })).toBeVisible();
    expect(screen.getByRole("button", { name: "ascending" })).toBeVisible();
  });

  it("should put the slowest snapshots first and keep the filters when duration is chosen", async ({
    user,
  }) => {
    vi.mocked(useSearchParams).mockReturnValue(new ReadonlyURLSearchParams("status=error"));
    render(<SnapshotSortControl />);

    await user.click(screen.getByRole("combobox", { name: "sort by status" }));
    await user.click(await screen.findByRole("option", { name: "duration" }));

    expect(mockPush).toHaveBeenCalledWith("/?status=error&sort=duration&sortDirection=desc");
  });

  it("should reverse the order of the current sort", async ({ user }) => {
    render(<SnapshotSortControl sort="name" />);

    await user.click(screen.getByRole("button", { name: "ascending" }));

    expect(mockPush).toHaveBeenCalledWith("/?sort=name&sortDirection=desc");
  });

  it("should drop the sort from the url when going back to the default order", async ({ user }) => {
    vi.mocked(useSearchParams).mockReturnValue(
      new ReadonlyURLSearchParams("sort=duration&sortDirection=desc"),
    );
    render(<SnapshotSortControl sort="duration" sortDirection="desc" />);

    await user.click(screen.getByRole("combobox", { name: "sort by duration" }));
    await user.click(await screen.findByRole("option", { name: "status" }));

    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("should change the order from the small screen menu", async ({ user }) => {
    render(<SnapshotSortControl sort="duration" sortDirection="desc" />);

    await user.click(screen.getByRole("button", { name: "sort by duration, descending" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "ascending" }));

    expect(mockPush).toHaveBeenCalledWith("/?sort=duration");
  });
});
