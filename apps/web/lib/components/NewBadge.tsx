import { Badge } from "@ovr/ui/components/badge";

type NewBadgeProps = {
  filled?: boolean;
};

export const NewBadge = ({ filled }: NewBadgeProps) =>
  filled ? (
    <Badge variant="solid" color="neutral" className="border-ovr-on-solid bg-white">
      new
    </Badge>
  ) : (
    <Badge color="neutral">new</Badge>
  );
