import { TypographySkeleton } from "@ovr/ui/components/typography";

import { OverviewButtonLinksListSkeleton } from "../_components/OverviewButtonLinksList";
import { OverviewPageShell } from "../_components/OverviewPageShell";
import { SlowestSnapshotsCardSkeleton } from "../_components/SlowestSnapshotsCard";
import { StackedBarChartCardSkeleton } from "../_components/StackedBarChartCard";

export default function Loading() {
  return (
    <OverviewPageShell
      heading={<TypographySkeleton variant="h1" className="w-40" />}
      links={<OverviewButtonLinksListSkeleton />}
      charts={
        <>
          <StackedBarChartCardSkeleton />
          <StackedBarChartCardSkeleton />
          <StackedBarChartCardSkeleton />
          <SlowestSnapshotsCardSkeleton />
        </>
      }
    />
  );
}
