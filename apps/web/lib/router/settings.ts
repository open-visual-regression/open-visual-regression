"use server";

import { ORPCError } from "@orpc/server";
import { revalidateTag } from "next/cache";

import { storedAnnouncementBannerSchema } from "@ovr/api/contracts/settings";
import {
  getDiffSettings as getStoredDiffSettings,
  saveDiffSettings,
} from "@ovr/builds/diffSettings";
import { dbClient } from "@ovr/db/client";
import {
  getStatusCheckSettings as getStoredStatusCheckSettings,
  saveStatusCheckSettings,
} from "@ovr/git-status/statusCheckSettings";

import { ANNOUNCEMENT_BANNER_CACHE_TAG } from "../announcements/banner";
import { hasDisallowedLinks } from "../announcements/links";
import { adminMiddleware, authenticatedMiddleware } from "./middleware";
import { os } from "./os";

export const getDiffSettings = os.settings.getDiffSettings
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .handler(async () => ({ settings: await getStoredDiffSettings() }))
  .actionable();

export const updateDiffSettings = os.settings.updateDiffSettings
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .handler(({ input, context }) => saveDiffSettings(input, context.user.id))
  .actionable();

export const getAnnouncementBanner = os.settings.getAnnouncementBanner
  .use(authenticatedMiddleware)
  .handler(async () => {
    const stored = await dbClient.settings.find("announcement_banner");
    return { banner: storedAnnouncementBannerSchema.parse(stored?.value) };
  })
  .actionable();

export const updateAnnouncementBanner = os.settings.updateAnnouncementBanner
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .handler(async ({ input, context }) => {
    if (hasDisallowedLinks(input.message)) {
      throw new ORPCError("BAD_REQUEST", {
        message: "links in the message must start with http:// or https://",
      });
    }

    await dbClient.settings.upsert({
      key: "announcement_banner",
      value: input,
      updatedBy: context.user.id,
    });

    // Expire straight away, so the next page load shows the new banner instead of the old one.
    revalidateTag(ANNOUNCEMENT_BANNER_CACHE_TAG, { expire: 0 });
  })
  .actionable();

// Any member can read these, since a project's settings page says when its status is combined.
export const getStatusCheckSettings = os.settings.getStatusCheckSettings
  .use(authenticatedMiddleware)
  .handler(async () => ({ settings: await getStoredStatusCheckSettings() }))
  .actionable();

export const updateStatusCheckSettings = os.settings.updateStatusCheckSettings
  .use(authenticatedMiddleware)
  .use(adminMiddleware)
  .handler(({ input, context }) => saveStatusCheckSettings(input, context.user.id))
  .actionable();
