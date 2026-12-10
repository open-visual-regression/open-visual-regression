import { useRouter } from "next/navigation";
import { vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { serverClient } from "@/lib/router";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { AccessTokensSection } from "../AccessTokensSection";

vi.mock("@/lib/router");
vi.mock("next/navigation");

const mockCreate = vi.mocked(serverClient.accessTokens.create);
const mockRefresh = vi.mocked(useRouter)().refresh;

const ACCESS_TOKEN = "ovr_pat_3f9a8c2b1d0e4f5a6b7c8d9e0f1a2b3c";

describe("AccessTokensSection", () => {
  it("should create the first access token from the empty state", async ({ user }) => {
    mockCreate.mockResolvedValue([null, { token: ACCESS_TOKEN }]);
    render(<AccessTokensSection accessTokens={[]} />);

    await user.click(screen.getByRole("button", { name: /create first access token/i }));
    await user.type(screen.getByLabelText(/name/i), "cursor");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    expect(await screen.findByRole("heading", { name: /access token created/i })).toBeVisible();
    expect(screen.getByText(ACCESS_TOKEN)).toBeVisible();
  });

  // Creating a token can re-render the page (a server action that writes a cookie, such as a
  // refreshed session cookie, makes Next.js refresh the route). For the first token that swaps
  // the empty state for the table, and the token must stay on screen through it.
  it("should keep the access token on screen when the first token replaces the empty state", async ({
    user,
  }) => {
    mockCreate.mockResolvedValue([null, { token: ACCESS_TOKEN }]);
    const { rerender } = render(<AccessTokensSection accessTokens={[]} />);

    await user.click(screen.getByRole("button", { name: /create first access token/i }));
    await user.type(screen.getByLabelText(/name/i), "cursor");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    expect(await screen.findByText(ACCESS_TOKEN)).toBeVisible();

    rerender(
      <AccessTokensSection
        accessTokens={[mocks.accessToken.generateAccessToken({ name: "cursor" })]}
      />,
    );

    expect(screen.getByRole("heading", { name: /access token created/i })).toBeVisible();
    expect(screen.getByText(ACCESS_TOKEN)).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /^done$/i }));

    expect(screen.queryByText(ACCESS_TOKEN)).not.toBeInTheDocument();
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("should create another access token from the header button", async ({ user }) => {
    mockCreate.mockResolvedValue([null, { token: ACCESS_TOKEN }]);
    render(<AccessTokensSection accessTokens={[mocks.accessToken.generateAccessToken()]} />);

    await user.click(screen.getByRole("button", { name: /new access token/i }));
    await user.type(screen.getByLabelText(/name/i), "ci");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    expect(await screen.findByText(ACCESS_TOKEN)).toBeVisible();
  });
});
