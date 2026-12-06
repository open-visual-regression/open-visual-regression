import { notFound } from "next/navigation";

import { Typography } from "@ovr/ui/components/typography";

import { ApiKeysSection } from "@/lib/components/api-keys/api-keys-section/ApiKeysSection";
import { serverClient } from "@/lib/router";
import { verifyRole } from "@/lib/utils/authorization";
import { serverError } from "@/lib/utils/errors";

import { AnnouncementBannerSection } from "./_components/announcement-banner-section/AnnouncementBannerSection";
import { UpdateOrganizationForm } from "./_components/update-organization-form/UpdateOrganizationForm";

export default async function SettingsOrganizationPage() {
  const verifyRoleResult = await verifyRole("admin");

  if (verifyRoleResult.status === "error") {
    serverError(verifyRoleResult.error);
  }

  if (!verifyRoleResult.data) {
    notFound();
  }

  const [[orgError, orgResult], [bannerError, bannerResult], [apiKeysError, apiKeysResult]] =
    await Promise.all([
      serverClient.organizations.getOne(),
      serverClient.settings.getAnnouncementBanner(),
      serverClient.apiKeys.listOrganizationKeys({}),
    ]);

  if (orgError) {
    serverError(orgError);
  }

  if (bannerError) {
    serverError(bannerError);
  }

  if (apiKeysError) {
    serverError(apiKeysError);
  }

  return (
    <div className="flex flex-col gap-6">
      <Typography variant="h1" as="h1">
        organization
      </Typography>
      <UpdateOrganizationForm organization={orgResult.organization} />
      <AnnouncementBannerSection banner={bannerResult.banner} />
      <ApiKeysSection scope={{ kind: "organization" }} apiKeys={apiKeysResult.apiKeys} />
    </div>
  );
}
