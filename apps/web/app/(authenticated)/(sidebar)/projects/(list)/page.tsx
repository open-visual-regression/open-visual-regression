import { dehydrate, HydrationBoundary, noop } from "@tanstack/react-query";

import { requireSession } from "@/lib/auth/session";
import { projectsListInfiniteOptions } from "@/lib/orpc/projects-query";
import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";
import { serverClient } from "@/lib/router";
import { serverError } from "@/lib/utils/errors";

import { NewProjectButton } from "../_components/new-project-button/NewProjectButton";
import { ProjectsHeading } from "../_components/ProjectsHeading";
import { ProjectsPageShell } from "../_components/ProjectsPageShell";
import { ProjectsSection } from "../_components/ProjectsSection";

export default async function ProjectsPage() {
  const session = await requireSession();

  const queryClient = getQueryClient();

  const [[countError, countResult]] = await Promise.all([
    serverClient.projects.count(),
    queryClient
      .infiniteQuery(orpcServer.projects.list.infiniteOptions(projectsListInfiniteOptions()))
      .catch(noop),
  ]);

  if (countError) {
    serverError(countError);
  }

  const { total } = countResult;

  return (
    <ProjectsPageShell
      heading={<ProjectsHeading total={total} />}
      action={<NewProjectButton role={session.user.role} />}
      content={
        <HydrationBoundary state={dehydrate(queryClient)}>
          <ProjectsSection role={session.user.role} />
        </HydrationBoundary>
      }
    />
  );
}
