import Link from "next/link";

import type { ApiKeySchema } from "@ovr/api/contracts/apiKeys";
import { Alert, AlertDescription, AlertTitle } from "@ovr/ui/components/alert";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import {
  ApiKeysTable,
  ApiKeysTableSkeleton,
} from "@/lib/components/api-keys/api-keys-section/ApiKeysTable";

import { NoProjectApiKeysSection } from "./NoProjectApiKeysSection";

type ProjectApiKeysSectionProps = {
  apiKeys: ApiKeySchema[];
};

export const ProjectApiKeysSection = ({ apiKeys }: ProjectApiKeysSectionProps) => (
  <div className="flex flex-col gap-4">
    <Typography variant="h2" as="h2">
      api keys
    </Typography>
    {apiKeys.length === 0 ? (
      <NoProjectApiKeysSection />
    ) : (
      <>
        <Alert color="amber">
          <AlertTitle>project api keys are deprecated</AlertTitle>
          <AlertDescription>
            these keys still work, but will stop working in a future release. upload with an{" "}
            <Link href="/settings/organization">organization api key</Link> instead, then revoke
            them.
          </AlertDescription>
        </Alert>
        <ApiKeysTable data={apiKeys} />
      </>
    )}
  </div>
);

export const ProjectApiKeysSectionSkeleton = () => (
  <div aria-hidden className="flex flex-col gap-4">
    <TypographySkeleton variant="h2" className="w-24" />
    <ApiKeysTableSkeleton />
  </div>
);
