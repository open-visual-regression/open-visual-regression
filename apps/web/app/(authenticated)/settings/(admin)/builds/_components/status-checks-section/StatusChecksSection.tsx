import type { StatusCheckSettings } from "@ovr/api/contracts/settings";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { StatusChecksForm, StatusChecksFormSkeleton } from "./StatusChecksForm";

type StatusChecksSectionProps = {
  settings: StatusCheckSettings;
};

export const StatusChecksSection = ({ settings }: StatusChecksSectionProps) => (
  <div className="flex flex-col gap-4">
    <Typography variant="h2" as="h2">
      status checks
    </Typography>
    <StatusChecksForm settings={settings} />
  </div>
);

export const StatusChecksSectionSkeleton = () => (
  <div aria-hidden className="flex flex-col gap-4">
    <TypographySkeleton variant="h2" className="w-40" />
    <StatusChecksFormSkeleton />
  </div>
);
