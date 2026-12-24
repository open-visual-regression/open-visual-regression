import { useId } from "react";

import { CardContent } from "@ovr/ui/components/card";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { CardSurface } from "@/lib/components/card-link/CardSurface";

type OverviewStatCardProps = {
  label: string;
  period: string;
  value: number;
};

export const OverviewStatCard = ({ label, period, value }: OverviewStatCardProps) => {
  const labelId = useId();

  return (
    <CardSurface>
      <CardContent className="flex flex-col-reverse gap-1">
        <dt id={labelId} className="flex flex-col">
          <Typography>{label}</Typography>
          <Typography variant="caption">{period}</Typography>
        </dt>
        <Typography variant="h1" as="dd" aria-labelledby={labelId} className="wrap-anywhere">
          {value.toLocaleString("en-US")}
        </Typography>
      </CardContent>
    </CardSurface>
  );
};

export const OverviewStatCardSkeleton = () => (
  <CardSurface aria-hidden>
    <CardContent className="flex flex-col gap-1">
      <TypographySkeleton variant="h1" className="w-20" />
      <div className="flex flex-col">
        <TypographySkeleton className="w-32" />
        <TypographySkeleton variant="caption" className="w-16" />
      </div>
    </CardContent>
  </CardSurface>
);
