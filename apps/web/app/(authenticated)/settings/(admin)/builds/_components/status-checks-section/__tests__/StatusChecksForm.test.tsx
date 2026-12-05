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

const combinedSettings: StatusCheckSettings = { combined: true, context: "Visual review" };

const renderComponent = (settings: StatusCheckSettings = DEFAULT_STATUS_CHECK_SETTINGS) =>
  render(
    <>
      <StatusChecksForm settings={settings} />
      <Toaster />
    </>,
  );

describe("StatusChecksForm", () => {
  it("should show the saved settings", () => {
    renderComponent(combinedSettings);

    expect(screen.getByRole("switch", { name: "combine status checks" })).toBeChecked();
    expect(screen.getByRole("textbox", { name: "check name" })).toHaveValue("Visual review");
  });

  it("should explain that ci has to finalize the commit", () => {
    renderComponent();

    expect(
      screen.getByRole("switch", { name: "combine status checks" }),
    ).toHaveAccessibleDescription(
      /stays pending until ci runs ovr commits finalize --commit <sha>/,
    );
  });

  it("should save the settings and disable the button while saving", async ({ user }) => {
    const update = Promise.withResolvers<[null, undefined]>();
    mockUpdate.mockReturnValue(update.promise);
    renderComponent();

    await user.click(screen.getByRole("switch", { name: "combine status checks" }));
    await user.clear(screen.getByRole("textbox", { name: "check name" }));
    await user.type(screen.getByRole("textbox", { name: "check name" }), "  Visual review  ");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled());
    expect(mockUpdate).toHaveBeenCalledWith(combinedSettings);

    update.resolve([null, undefined]);

    expect(
      await screen.findByText("builds now report to one status check per commit"),
    ).toBeVisible();
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("should confirm that projects post their own checks once it's switched off", async ({
    user,
  }) => {
    mockUpdate.mockResolvedValue([null, undefined]);
    renderComponent(combinedSettings);

    await user.click(screen.getByRole("switch", { name: "combine status checks" }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({ combined: false, context: "Visual review" }),
    );
    expect(await screen.findByText("each project now posts its own status check")).toBeVisible();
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
    renderComponent(combinedSettings);

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("something went wrong")).toBeVisible();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
