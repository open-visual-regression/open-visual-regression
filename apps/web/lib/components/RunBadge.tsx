import { Badge, type BadgeProps } from "@ovr/ui/components/badge";

type RunBadgeProps = Pick<BadgeProps, "size"> & {
  runNumber: number;
};

// Marks a rebuild or a CI re-run of a commit, so its builds can be told apart. The first run has
// no badge.
export const RunBadge = ({ runNumber, size }: RunBadgeProps) =>
  runNumber > 1 ? (
    <Badge color="neutral" size={size}>
      run {runNumber}
    </Badge>
  ) : null;
