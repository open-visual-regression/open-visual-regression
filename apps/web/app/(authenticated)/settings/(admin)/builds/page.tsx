import { notFound } from "next/navigation";

import { Typography } from "@ovr/ui/components/typography";

import { serverClient } from "@/lib/router";
import { verifyRole } from "@/lib/utils/authorization";
import { serverError } from "@/lib/utils/errors";

import { DiffSettingsSection } from "./_components/diff-settings-section/DiffSettingsSection";
import { StatusChecksSection } from "./_components/status-checks-section/StatusChecksSection";

export default async function SettingsBuildsPage() {
  const verifyRoleResult = await verifyRole("admin");

  if (verifyRoleResult.status === "error") {
    serverError(verifyRoleResult.error);
  }

  if (!verifyRoleResult.data) {
    notFound();
  }

  const [
    [diffSettingsError, diffSettingsResult],
    [statusCheckSettingsError, statusCheckSettingsResult],
  ] = await Promise.all([
    serverClient.settings.getDiffSettings(),
    serverClient.settings.getStatusCheckSettings(),
  ]);

  if (diffSettingsError) {
    serverError(diffSettingsError);
  }

  if (statusCheckSettingsError) {
    serverError(statusCheckSettingsError);
  }

  return (
    <div className="flex flex-col gap-6">
      <Typography variant="h1" as="h1">
        builds
      </Typography>
      <DiffSettingsSection settings={diffSettingsResult.settings} />
      <StatusChecksSection settings={statusCheckSettingsResult.settings} />
    </div>
  );
}
