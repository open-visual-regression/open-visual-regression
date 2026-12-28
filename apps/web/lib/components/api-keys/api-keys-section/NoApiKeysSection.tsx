import { Card, CardContent, CardHeader } from "@ovr/ui/components/card";
import { Icon, PlusIcon } from "@ovr/ui/components/icon";
import { Typography } from "@ovr/ui/components/typography";

import { CreateApiKeyModalButton } from "../create-api-key/CreateApiKeyModalButton";

export const NoApiKeysSection = () => (
  <Card className="bg-pixel-grid py-20">
    <CardHeader className="flex justify-center">
      <Typography variant="h2" as="h2">
        no api keys yet
      </Typography>
    </CardHeader>
    <CardContent className="flex flex-col items-center justify-center gap-6">
      <Typography variant="caption" className="text-sm">
        an organization api key uploads snapshots to any project, so ci needs only one secret.
      </Typography>
      <CreateApiKeyModalButton variant="solid" color="accent" size="lg">
        <Icon icon={PlusIcon} />
        create first api key
      </CreateApiKeyModalButton>
    </CardContent>
  </Card>
);
