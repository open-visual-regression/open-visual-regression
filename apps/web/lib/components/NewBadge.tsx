import { Badge, type BadgeProps } from "@ovr/ui/components/badge";

type NewBadgeProps = Pick<BadgeProps, "variant">;

export const NewBadge = ({ variant }: NewBadgeProps) => (
  <Badge variant={variant} color="white">
    new
  </Badge>
);
