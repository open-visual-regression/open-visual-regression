import { cacheLife, cacheTag } from "next/cache";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

import {
  DEFAULT_ANNOUNCEMENT_BANNER,
  storedAnnouncementBannerSchema,
  type AnnouncementBanner,
} from "@ovr/api/contracts/settings";
import { dbClient } from "@ovr/db/client";
import { createLogger } from "@ovr/logger";

const logger = createLogger("announcement-banner");

export const ANNOUNCEMENT_BANNER_CACHE_TAG = "announcement-banner";

/**
 * The banner every signed-in page shows above the nav. It's cached so it can be part of the
 * prerendered page shell, which means it's never fetched per request and never shifts the page
 * when it appears. Saving the banner clears the cache on the web instance that handled the save.
 * Other instances pick the change up within a minute.
 */
export const getCachedAnnouncementBanner = async (): Promise<AnnouncementBanner> => {
  "use cache";
  cacheTag(ANNOUNCEMENT_BANNER_CACHE_TAG);
  // stale and expire stay at 5 minutes or more, or the banner is left out of the page shell.
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });

  // There's no database during `next build`, so the build prerenders with the banner off.
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) {
    return DEFAULT_ANNOUNCEMENT_BANNER;
  }

  try {
    const stored = await dbClient.settings.find("announcement_banner");
    return storedAnnouncementBannerSchema.parse(stored?.value);
  } catch (err) {
    logger.error({ err }, "failed to read the announcement banner");
    return DEFAULT_ANNOUNCEMENT_BANNER;
  }
};
