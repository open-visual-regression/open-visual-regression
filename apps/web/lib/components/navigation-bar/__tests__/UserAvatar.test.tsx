import { vi } from "vitest";

import { Toaster } from "@ovr/ui/components/sonner";

import { serverClient } from "@/lib/router";
import { createORPCError } from "@/lib/testing/orpc";
import { describe, expect, it, render, screen, waitFor, within } from "@/test-utils";

import { UserAvatar } from "../UserAvatar";

vi.mock("@/lib/router");

const mockSignOut = vi.mocked(serverClient.auth.signOut);

describe("UserAvatar", () => {
  it("should show settings and sign out in the menu, and close it when settings is selected", async ({
    user,
  }) => {
    render(<UserAvatar name="Tom Fischer" />);

    await user.click(screen.getByRole("button", { name: "User menu for Tom Fischer" }));

    const settingsLink = await screen.findByRole("menuitem", { name: "settings" });
    expect(settingsLink).toHaveAttribute("href", "/settings");
    expect(screen.getByRole("menuitem", { name: /sign out/i })).toBeVisible();

    await user.click(settingsLink);

    await waitFor(() => {
      expect(screen.queryByRole("menuitem", { name: /sign out/i })).not.toBeInTheDocument();
    });
  });

  it("should show the user's image in the menu button", () => {
    render(<UserAvatar name="Tom Fischer" image="https://idp.example.com/tom.png" />);

    expect(
      within(screen.getByRole("button", { name: "User menu for Tom Fischer" })).getByRole("img", {
        name: "Tom Fischer",
      }),
    ).toHaveAttribute("src", "https://idp.example.com/tom.png");
  });

  it("should show an error toast if signing out fails", async ({ user }) => {
    mockSignOut.mockResolvedValue([createORPCError("INTERNAL_SERVER_ERROR"), undefined]);

    render(
      <>
        <UserAvatar name="Tom Fischer" />
        <Toaster />
      </>,
    );

    await user.click(screen.getByRole("button", { name: "User menu for Tom Fischer" }));
    await user.click(await screen.findByRole("menuitem", { name: /sign out/i }));

    expect(await screen.findByText("INTERNAL_SERVER_ERROR")).toBeVisible();
  });
});
