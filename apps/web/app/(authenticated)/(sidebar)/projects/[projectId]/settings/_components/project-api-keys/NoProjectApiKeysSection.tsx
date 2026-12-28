import { Card, CardContent } from "@ovr/ui/components/card";
import { Typography } from "@ovr/ui/components/typography";

import { ButtonLink } from "@/lib/components/button-link/ButtonLink";

export const NoProjectApiKeysSection = () => (
  <Card className="bg-pixel-grid py-20">
    <CardContent className="flex flex-col items-center justify-center gap-6">
      <Typography variant="caption" className="text-center text-sm">
        an organization api key is required to upload snapshots to this project.
      </Typography>
      <ButtonLink href="/settings/organization" variant="outline" color="neutral">
        organization settings
      </ButtonLink>
    </CardContent>
  </Card>
);
