import Link from "next/link";

import { type ApiKeySchema } from "@ovr/api/contracts/apiKeys";
import { Icon, PlusIcon } from "@ovr/ui/components/icon";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { CreateApiKeyModal } from "../create-api-key/CreateApiKeyModal";
import { CreateApiKeyModalButton } from "../create-api-key/CreateApiKeyModalButton";
import type { ApiKeyScope } from "../scope";
import { ApiKeysTable, ApiKeysTableSkeleton } from "./ApiKeysTable";
import { NoApiKeysSection } from "./NoApiKeysSection";

type ApiKeysSectionProps = {
  scope: ApiKeyScope;
  apiKeys: ApiKeySchema[];
};

const DESCRIPTIONS = {
  project: (
    <>
      keys here upload to this project only. to upload to every project with one key, create an{" "}
      <Link href="/settings/organization" className="underline underline-offset-4">
        organization api key
      </Link>
      .
    </>
  ),
  organization:
    "keys here can upload to any project in the organization, including main-branch builds.",
} satisfies Record<ApiKeyScope["kind"], React.ReactNode>;

export const ApiKeysSection = ({ scope, apiKeys }: ApiKeysSectionProps) => (
  <CreateApiKeyModal scope={scope}>
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <Typography variant="h2" as="h2">
            api keys
          </Typography>
          <CreateApiKeyModalButton>
            <Icon icon={PlusIcon} />
            new api key
          </CreateApiKeyModalButton>
        </div>
        <Typography variant="caption" className="text-sm">
          {DESCRIPTIONS[scope.kind]}
        </Typography>
      </div>
      {apiKeys.length === 0 ? <NoApiKeysSection scope={scope} /> : <ApiKeysTable data={apiKeys} />}
    </div>
  </CreateApiKeyModal>
);

export const ApiKeysSectionSkeleton = () => (
  <div aria-hidden className="flex flex-col gap-4">
    <div className="flex items-center justify-between">
      <TypographySkeleton variant="h2" className="w-24" />
      <Skeleton className="h-8 w-28 rounded-lg" />
    </div>
    <TypographySkeleton variant="caption" className="w-2/3" />
    <ApiKeysTableSkeleton />
  </div>
);
