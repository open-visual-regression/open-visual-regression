import { TypographySkeleton } from "@ovr/ui/components/typography";

import { OverviewButtonLinksListSkeleton } from "../_components/OverviewButtonLinksList";
import { OverviewPageShell } from "../_components/OverviewPageShell";
import { OverviewStatsSkeleton } from "../_components/OverviewStats";

export default function Loading() {
  return (
    <OverviewPageShell
      heading={<TypographySkeleton variant="h1" className="w-40" />}
      stats={<OverviewStatsSkeleton />}
      links={<OverviewButtonLinksListSkeleton />}
    />
  );
}
