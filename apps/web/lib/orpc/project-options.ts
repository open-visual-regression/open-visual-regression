import { type FacetOption } from "@/lib/components/facet/FacetOptionsList";

import { orpcServerClient } from "./server";

type ProjectSummary = { id: string; name: string };

// The project facet loads a first page of projects up front and searches the rest. A selected
// project outside that page is looked up by id, so the facet can show its name instead of its id.
export const toProjectOptions = async (
  projects: ProjectSummary[],
  selectedIds: string[] = [],
): Promise<FacetOption<string>[]> => {
  const loadedIds = new Set(projects.map((project) => project.id));
  const missing = await Promise.allSettled(
    selectedIds
      .filter((projectId) => !loadedIds.has(projectId))
      .map((projectId) => orpcServerClient.projects.getOne({ projectId })),
  );
  const selectedProjects = missing.flatMap((result) =>
    result.status === "fulfilled" ? [result.value.project] : [],
  );

  return [...projects, ...selectedProjects].map((project) => ({
    value: project.id,
    label: project.name,
  }));
};
