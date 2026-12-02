import type { AnnouncementBanner } from "@ovr/api/contracts/settings";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { AnnouncementBannerForm, AnnouncementBannerFormSkeleton } from "./AnnouncementBannerForm";

type AnnouncementBannerSectionProps = {
  banner: AnnouncementBanner;
};

export const AnnouncementBannerSection = ({ banner }: AnnouncementBannerSectionProps) => (
  <div className="flex flex-col gap-4">
    <Typography variant="h2" as="h2">
      announcement banner
    </Typography>
    <AnnouncementBannerForm banner={banner} />
  </div>
);

export const AnnouncementBannerSectionSkeleton = () => (
  <div aria-hidden className="flex flex-col gap-4">
    <TypographySkeleton variant="h2" className="w-48" />
    <AnnouncementBannerFormSkeleton />
  </div>
);
