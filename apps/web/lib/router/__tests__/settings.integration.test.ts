import { revalidateTag } from "next/cache";
import { vi } from "vitest";

import {
  DEFAULT_ANNOUNCEMENT_BANNER,
  DEFAULT_DIFF_SETTINGS,
  DEFAULT_STATUS_CHECK_SETTINGS,
  type AnnouncementBanner,
  type DiffSettings,
  type StatusCheckSettings,
} from "@ovr/api/contracts/settings";
import { dbClient } from "@ovr/db/client";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("settings", () => {
  test("should return UNAUTHORIZED for the diff settings when no session cookie is provided", async () => {
    const [error] = await serverClient.settings.getDiffSettings();
    expect(error?.code).toBe("UNAUTHORIZED");
  });

  test("should return FORBIDDEN for the diff settings when the session user is not an admin", async ({
    reviewer: _,
  }) => {
    const [error] = await serverClient.settings.getDiffSettings();
    expect(error?.code).toBe("FORBIDDEN");
  });

  test("should return the default diff settings when none have been saved", async ({
    admin: _,
  }) => {
    const [error, result] = await serverClient.settings.getDiffSettings();

    expect(error).toBeNull();
    expect(result?.settings).toEqual(DEFAULT_DIFF_SETTINGS);
  });

  test("should return UNAUTHORIZED when saving diff settings without a session cookie", async () => {
    const [error] = await serverClient.settings.updateDiffSettings({ highlight: "exact" });
    expect(error?.code).toBe("UNAUTHORIZED");
  });

  test("should return FORBIDDEN when a user who is not an admin saves diff settings", async ({
    reviewer: _,
  }) => {
    const [error] = await serverClient.settings.updateDiffSettings({ highlight: "exact" });
    expect(error?.code).toBe("FORBIDDEN");
  });

  test("should return BAD_REQUEST for an unknown diff highlight", async ({ admin: _ }) => {
    const [error] = await serverClient.settings.updateDiffSettings({
      highlight: "fuzzy",
    } as unknown as DiffSettings);
    expect(error?.code).toBe("BAD_REQUEST");
  });

  test("should save the diff settings so they are returned afterwards", async ({ admin: _ }) => {
    const [updateError] = await serverClient.settings.updateDiffSettings({ highlight: "exact" });
    const [, result] = await serverClient.settings.getDiffSettings();

    expect(updateError).toBeNull();
    expect(result?.settings).toEqual({ highlight: "exact" });
  });

  describe("announcement banner", () => {
    const banner: AnnouncementBanner = {
      enabled: true,
      message:
        "Scheduled maintenance on Saturday from 18:00 UTC. Questions go to [#ops](https://acme.slack.com/archives/C0123).",
    };

    test("should return UNAUTHORIZED without a session cookie", async () => {
      const [error] = await serverClient.settings.getAnnouncementBanner();
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return the banner switched off when none has been saved", async ({
      reviewer: _,
    }) => {
      const [error, result] = await serverClient.settings.getAnnouncementBanner();

      expect(error).toBeNull();
      expect(result?.banner).toEqual(DEFAULT_ANNOUNCEMENT_BANNER);
    });

    test("should return FORBIDDEN when a user who is not an admin saves the banner", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.settings.updateAnnouncementBanner(banner);
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should save the banner so every signed-in user gets it", async ({ admin: _ }) => {
      const [updateError] = await serverClient.settings.updateAnnouncementBanner(banner);
      const [, result] = await serverClient.settings.getAnnouncementBanner();

      expect(updateError).toBeNull();
      expect(result?.banner).toEqual(banner);
      expect(revalidateTag).toHaveBeenCalledWith("announcement-banner", { expire: 0 });
    });

    test("should return BAD_REQUEST when switching the banner on without a message", async ({
      admin: _,
    }) => {
      const [error] = await serverClient.settings.updateAnnouncementBanner({
        ...banner,
        message: "   ",
      });
      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should allow saving the banner switched off without a message", async ({ admin: _ }) => {
      const [error] = await serverClient.settings.updateAnnouncementBanner({
        enabled: false,
        message: "",
      });
      expect(error).toBeNull();
    });

    test("should return BAD_REQUEST for a link in the message that isn't http or https", async ({
      admin: _,
    }) => {
      const [error] = await serverClient.settings.updateAnnouncementBanner({
        ...banner,
        message: "Read [the notes](javascript:alert(1)).",
      });
      expect(error?.code).toBe("BAD_REQUEST");
      expect(error?.message).toBe("links in the message must start with http:// or https://");
      expect(revalidateTag).not.toHaveBeenCalled();
    });

    test("should return the banner switched off when the stored value is invalid", async ({
      admin,
    }) => {
      await dbClient.settings.upsert({
        key: "announcement_banner",
        value: { enabled: "yes", message: 42 },
        updatedBy: admin.id,
      });

      const [, result] = await serverClient.settings.getAnnouncementBanner();

      expect(result?.banner).toEqual(DEFAULT_ANNOUNCEMENT_BANNER);
    });
  });

  describe("status checks", () => {
    const combined: StatusCheckSettings = { combined: true, context: "Visual review" };

    test("should return UNAUTHORIZED without a session cookie", async () => {
      const [error] = await serverClient.settings.getStatusCheckSettings();
      expect(error?.code).toBe("UNAUTHORIZED");
    });

    test("should return one status per project when none have been saved", async ({
      reviewer: _,
    }) => {
      const [error, result] = await serverClient.settings.getStatusCheckSettings();

      expect(error).toBeNull();
      expect(result?.settings).toEqual(DEFAULT_STATUS_CHECK_SETTINGS);
    });

    test("should return FORBIDDEN when a user who is not an admin saves them", async ({
      reviewer: _,
    }) => {
      const [error] = await serverClient.settings.updateStatusCheckSettings(combined);
      expect(error?.code).toBe("FORBIDDEN");
    });

    test("should save them so every member reads them afterwards", async ({ admin: _ }) => {
      const [updateError] = await serverClient.settings.updateStatusCheckSettings(combined);
      const [, result] = await serverClient.settings.getStatusCheckSettings();

      expect(updateError).toBeNull();
      expect(result?.settings).toEqual(combined);
    });

    test("should trim the check name before saving it", async ({ admin: _ }) => {
      await serverClient.settings.updateStatusCheckSettings({
        combined: true,
        context: "  Visual review  ",
      });
      const [, result] = await serverClient.settings.getStatusCheckSettings();

      expect(result?.settings.context).toBe("Visual review");
    });

    test("should return BAD_REQUEST for a blank check name", async ({ admin: _ }) => {
      const [error] = await serverClient.settings.updateStatusCheckSettings({
        combined: true,
        context: "   ",
      });
      expect(error?.code).toBe("BAD_REQUEST");
    });

    test("should fall back to the defaults when the stored value is invalid", async ({ admin }) => {
      await dbClient.settings.upsert({
        key: "status_checks",
        value: { combined: "yes", context: "" },
        updatedBy: admin.id,
      });

      const [, result] = await serverClient.settings.getStatusCheckSettings();

      expect(result?.settings).toEqual(DEFAULT_STATUS_CHECK_SETTINGS);
    });
  });
});
