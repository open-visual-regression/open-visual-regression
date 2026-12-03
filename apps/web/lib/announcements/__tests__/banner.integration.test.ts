import { afterEach, vi } from "vitest";

import { DEFAULT_ANNOUNCEMENT_BANNER } from "@ovr/api/contracts/settings";
import { dbClient } from "@ovr/db/client";

import { describe, expect, test } from "@/lib/testing/fixtures";

import { getCachedAnnouncementBanner } from "../banner";

vi.mock("next/headers");
// "use cache" only applies inside Next, so here the function reads straight from the database.
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));

describe("getCachedAnnouncementBanner", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("should return the banner switched off when none has been saved", async () => {
    expect(await getCachedAnnouncementBanner()).toEqual(DEFAULT_ANNOUNCEMENT_BANNER);
  });

  test("should return the saved banner", async ({ admin }) => {
    const banner = { enabled: true, message: "Upgrade complete." };
    await dbClient.settings.upsert({
      key: "announcement_banner",
      value: banner,
      updatedBy: admin.id,
    });

    expect(await getCachedAnnouncementBanner()).toEqual(banner);
  });

  test("should return the banner switched off when the stored value is invalid", async ({
    admin,
  }) => {
    await dbClient.settings.upsert({
      key: "announcement_banner",
      value: { enabled: "yes", message: 42 },
      updatedBy: admin.id,
    });

    expect(await getCachedAnnouncementBanner()).toEqual(DEFAULT_ANNOUNCEMENT_BANNER);
  });

  test("should return the banner switched off during the production build", async ({ admin }) => {
    await dbClient.settings.upsert({
      key: "announcement_banner",
      value: { enabled: true, message: "Upgrade complete." },
      updatedBy: admin.id,
    });
    vi.stubEnv("NEXT_PHASE", "phase-production-build");

    expect(await getCachedAnnouncementBanner()).toEqual(DEFAULT_ANNOUNCEMENT_BANNER);
  });
});
