import { Badge, type BadgeProps } from "@ovr/ui/components/badge";

type RunBadgeProps = Pick<BadgeProps, "size"> & {
  runNumber: number;
};

export const RunBadge = ({ runNumber, size }: RunBadgeProps) =>
  runNumber > 1 ? (
    <Badge color="neutral" size={size}>
      run {runNumber}
    </Badge>
  ) : null;
