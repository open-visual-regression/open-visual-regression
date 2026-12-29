import { Skeleton } from "@ovr/ui/components/skeleton";

import { ResponsiveActionButtonSkeleton } from "@/lib/components/responsive-action-button/ResponsiveActionButton";

export type SnapshotActionsRowProps = {
  navigation: React.ReactNode;
  children: React.ReactNode;
};

export const SnapshotActionsRow = ({ navigation, children }: SnapshotActionsRowProps) => (
  <div className="flex shrink-0 flex-row justify-between border-b bg-ovr-elevated px-5 py-2 md:px-6 lg:px-10">
    <div className="flex flex-row items-center gap-2">{navigation}</div>
    <div className="flex flex-row items-center gap-2">{children}</div>
  </div>
);

export type SnapshotActionsRowSkeletonProps = Pick<SnapshotActionsRowProps, "children">;

export const SnapshotActionsRowSkeleton = ({ children }: SnapshotActionsRowSkeletonProps) => (
  <SnapshotActionsRow
    navigation={
      <>
        <ResponsiveActionButtonSkeleton className="lg:w-16" />
        <ResponsiveActionButtonSkeleton className="lg:w-16" />
        <Skeleton className="h-4 w-6" />
        <ResponsiveActionButtonSkeleton className="lg:w-16" />
      </>
    }
  >
    {children}
    <Skeleton className="size-7 shrink-0 rounded-md" />
  </SnapshotActionsRow>
);
