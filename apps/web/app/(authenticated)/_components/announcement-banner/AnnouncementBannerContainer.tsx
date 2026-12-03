import { getCachedAnnouncementBanner } from "@/lib/announcements/banner";

import { AnnouncementBanner } from "./AnnouncementBanner";

/** Shows the admin's announcement above the nav, from the cached setting. */
export const AnnouncementBannerContainer = async () => (
  <AnnouncementBanner banner={await getCachedAnnouncementBanner()} />
);
