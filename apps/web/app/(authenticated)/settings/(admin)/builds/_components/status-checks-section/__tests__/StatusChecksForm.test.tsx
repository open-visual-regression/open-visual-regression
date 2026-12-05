import { useRouter } from "next/navigation";
import { vi } from "vitest";

import {
  DEFAULT_STATUS_CHECK_SETTINGS,
  STATUS_CHECK_CONTEXT_MAX_LENGTH,
  type StatusCheckSettings,
} from "@ovr/api/contracts/settings";
import { Toaster } from "@ovr/ui/components/sonner";

import { serverClient } from "@/lib/router";
import { describe, expect, it, render, screen, waitFor } from "@/test-utils";

import { StatusChecksForm } from "../StatusChecksForm";

vi.mock("@/lib/router");
vi.mock("next/navigation");

const mockUpdate = vi.mocked(serverClient.settings.updateStatusCheckSettings);
const mockRefresh = vi.mocked(useRouter)().refresh;

const namedSettings: StatusCheckSettings = { context: "Visual review" };

const renderComponent = (settings: StatusCheckSettings = DEFAULT_STATUS_CHECK_SETTINGS) =>
  render(
    <>
      <StatusChecksForm settings={settings} />
      <Toaster />
    </>,
  );

describe("StatusChecksForm", () => {
  it("should show the saved check name", () => {
    renderComponent(namedSettings);

    expect(screen.getByRole("textbox", { name: "check name" })).toHaveValue("Visual review");
  });

  it("should save the check name and disable the button while saving", async ({ user }) => {
    const update = Promise.withResolvers<[null, undefined]>();
    mockUpdate.mockReturnValue(update.promise);
    renderComponent();

    await user.clear(screen.getByRole("textbox", { name: "check name" }));
    await user.type(screen.getByRole("textbox", { name: "check name" }), "  Visual review  ");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled());
    expect(mockUpdate).toHaveBeenCalledWith(namedSettings);

    update.resolve([null, undefined]);

    expect(await screen.findByText("status check name saved")).toBeVisible();
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("should not save without a check name", async ({ user }) => {
    renderComponent();

    await user.clear(screen.getByRole("textbox", { name: "check name" }));
    await user.type(screen.getByRole("textbox", { name: "check name" }), "   ");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("you must enter a check name")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "check name" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("should not save a check name over the limit", async ({ user }) => {
    renderComponent();

    await user.clear(screen.getByRole("textbox", { name: "check name" }));
    await user.click(screen.getByRole("textbox", { name: "check name" }));
    await user.paste("x".repeat(STATUS_CHECK_CONTEXT_MAX_LENGTH + 1));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(
      await screen.findByText(
        `keep the check name to ${STATUS_CHECK_CONTEXT_MAX_LENGTH} characters or fewer`,
      ),
    ).toBeVisible();
    expect(mockUpdate).not.toHaveBeenCalled();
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
    renderComponent(namedSettings);

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("something went wrong")).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
