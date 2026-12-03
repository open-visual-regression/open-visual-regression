import { useRouter } from "next/navigation";
import { vi } from "vitest";

import { DEFAULT_ANNOUNCEMENT_BANNER, type AnnouncementBanner } from "@ovr/api/contracts/settings";
import { Toaster } from "@ovr/ui/components/sonner";

import { serverClient } from "@/lib/router";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { AnnouncementBannerForm } from "../AnnouncementBannerForm";

vi.mock("@/lib/router");
vi.mock("next/navigation");

const mockUpdate = vi.mocked(serverClient.settings.updateAnnouncementBanner);
const mockRefresh = vi.mocked(useRouter)().refresh;

const savedBanner: AnnouncementBanner = {
  enabled: true,
  message:
    "Scheduled maintenance on Saturday. Questions go to [#ops](https://acme.slack.com/archives/C0123).",
};

const renderComponent = (banner: AnnouncementBanner = DEFAULT_ANNOUNCEMENT_BANNER) =>
  render(
    <>
      <AnnouncementBannerForm banner={banner} />
      <Toaster />
    </>,
  );

describe("AnnouncementBannerForm", () => {
  it("should show the saved banner", () => {
    renderComponent(savedBanner);

    expect(screen.getByRole("switch", { name: "show banner" })).toBeChecked();
    expect(screen.getByLabelText("message")).toHaveValue(savedBanner.message);
    expect(screen.queryByLabelText(/link/)).not.toBeInTheDocument();
  });

  it("should save the banner and disable the button while saving", async ({ user }) => {
    const update = Promise.withResolvers<[null, undefined]>();
    mockUpdate.mockReturnValue(update.promise);
    renderComponent();

    await user.click(screen.getByRole("switch", { name: "show banner" }));
    await user.type(
      screen.getByLabelText("message"),
      "  Upgrade complete. See the [[release notes](https://example.com/notes).  ",
    );
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled());
    expect(mockUpdate).toHaveBeenCalledWith({
      enabled: true,
      message: "Upgrade complete. See the [release notes](https://example.com/notes).",
    });

    update.resolve([null, undefined]);

    expect(await screen.findByText("announcement banner shown")).toBeVisible();
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("should save the banner switched off and keep the message", async ({ user }) => {
    mockUpdate.mockResolvedValue([null, undefined]);
    renderComponent(savedBanner);

    await user.click(screen.getByRole("switch", { name: "show banner" }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({ enabled: false, message: savedBanner.message }),
    );
    expect(await screen.findByText("announcement banner hidden")).toBeVisible();
  });

  it("should not save when the banner is switched on without a message", async ({ user }) => {
    renderComponent();

    await user.click(screen.getByRole("switch", { name: "show banner" }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("you must enter a message to show the banner")).toBeVisible();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("should show the server's error under the message when a link is rejected", async ({
    user,
  }) => {
    mockUpdate.mockResolvedValue([
      {
        message: "links in the message must start with http:// or https://",
        code: "BAD_REQUEST",
        status: 400,
        data: undefined,
        defined: false,
      },
      undefined,
    ]);
    renderComponent(savedBanner);

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(
      await screen.findByText("links in the message must start with http:// or https://"),
    ).toBeVisible();
    expect(screen.getByLabelText("message")).toHaveAttribute("aria-invalid", "true");
  });

  it("should show the error message when saving fails", async ({ user }) => {
    mockUpdate.mockResolvedValue([
      {
        message: "something went wrong",
        code: "INTERNAL_SERVER_ERROR",
        status: 500,
        data: undefined,
        defined: false,
      },
      undefined,
    ]);
    renderComponent(savedBanner);

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("something went wrong")).toBeVisible();
  });

  it("should count the message's characters against the limit as it's typed", async ({ user }) => {
    renderComponent();

    expect(screen.getByText("0/500")).toBeVisible();
    expect(screen.getByLabelText("message")).toHaveAccessibleDescription("0 of 500 characters");

    await user.type(screen.getByLabelText("message"), "  Upgrade complete.  ");

    expect(screen.getByText("17/500")).toBeVisible();
    expect(screen.getByLabelText("message")).toHaveAccessibleDescription("17 of 500 characters");
  });

  it("should let the message go over the limit but not save it", async ({ user }) => {
    renderComponent();

    await user.click(screen.getByLabelText("message"));
    await user.paste("x".repeat(501));

    expect(screen.getByLabelText("message")).toHaveValue("x".repeat(501));
    expect(screen.getByText("501/500")).toHaveClass("text-destructive");
    expect(screen.getByLabelText("message")).toHaveAccessibleDescription("501 of 500 characters");

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("keep the message to 500 characters or fewer")).toBeVisible();
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
