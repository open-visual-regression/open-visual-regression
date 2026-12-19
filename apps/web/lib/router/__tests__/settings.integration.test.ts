import { revalidateTag } from "next/cache";
import { vi } from "vitest";

import { DEFAULT_ANNOUNCEMENT_BANNER, type AnnouncementBanner } from "@ovr/api/contracts/settings";
import { dbClient } from "@ovr/db/client";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

describe("settings", () => {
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
});
