import { notFound } from "next/navigation";

import { Typography } from "@ovr/ui/components/typography";

import { serverClient } from "@/lib/router";
import { verifyRole } from "@/lib/utils/authorization";
import { serverError } from "@/lib/utils/errors";

import { ApiKeysSection } from "./_components/api-keys-section/ApiKeysSection";
import { DeleteProjectSection } from "./_components/delete-project/DeleteProjectSection";
import { GitIntegrationSection } from "./_components/git-integration/GitIntegrationSection";
import { UpdateProjectForm } from "./_components/update-project-form/UpdateProjectForm";

export type ProjectSettingsPageProps = PageProps<"/projects/[projectId]/settings">;

export default async function ProjectSettingsPage(props: ProjectSettingsPageProps) {
  const { projectId } = await props.params;

  const verifyRoleResult = await verifyRole("admin");

  if (verifyRoleResult.status === "error") {
    serverError(verifyRoleResult.error);
  }

  if (!verifyRoleResult.data) {
    notFound();
  }

  const [
    [projectError, projectResult],
    [apiKeysError, apiKeysResult],
    [gitIntegrationError, gitIntegrationResult],
    [statusCheckSettingsError, statusCheckSettingsResult],
  ] = await Promise.all([
    serverClient.projects.getOne({ projectId }),
    serverClient.apiKeys.list({ projectId }),
    serverClient.gitIntegrations.get({ projectId }),
    serverClient.settings.getStatusCheckSettings(),
  ]);

  if (projectError?.code === "NOT_FOUND") {
    return notFound();
  }

  if (projectError || apiKeysError || gitIntegrationError || statusCheckSettingsError) {
    serverError(projectError || apiKeysError || gitIntegrationError || statusCheckSettingsError);
  }

  const { settings: statusCheckSettings } = statusCheckSettingsResult;

  return (
    <div className="flex flex-col gap-6">
      <Typography variant="h1" as="h1">
        settings
      </Typography>
      <div className="flex flex-col gap-6 w-full lg:w-2/3">
        <UpdateProjectForm
          project={projectResult.project}
          statusCheckName={statusCheckSettings.context}
        />
        <GitIntegrationSection
          projectId={projectId}
          integration={gitIntegrationResult.integration}
          availableAuthTypes={gitIntegrationResult.availableAuthTypes}
          combinedStatusCheck={
            projectResult.project.combinedStatusCheck ? statusCheckSettings.context : null
          }
        />
        <ApiKeysSection projectId={projectId} apiKeys={apiKeysResult.apiKeys} />
        <DeleteProjectSection project={projectResult.project} />
      </div>
    </div>
  );
}
