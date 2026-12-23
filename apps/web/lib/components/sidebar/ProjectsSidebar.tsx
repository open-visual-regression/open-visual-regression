"use client";

import type { BuildSchema } from "@ovr/api/contracts/builds";
import type { ProjectDto } from "@ovr/api/contracts/projects";

import { ProjectsSidebarLinks } from "@/lib/components/sidebar/ProjectsSidebarLinks";
import { RecentBuildsSidebarLinks } from "@/lib/components/sidebar/RecentBuildsSidebarLinks";
import { Sidebar } from "@/lib/components/sidebar/Sidebar";

type ProjectsSidebarProps = {
  projects: Pick<ProjectDto, "id" | "name">[];
  total: number;
  builds: BuildSchema[];
  version?: string;
};

const ProjectsSidebar = ({ projects, total, builds, version }: ProjectsSidebarProps) => (
  <Sidebar version={version}>
    <div className="flex min-h-0 flex-1 flex-col">
      <RecentBuildsSidebarLinks builds={builds} />
      <ProjectsSidebarLinks projects={projects} total={total} />
    </div>
  </Sidebar>
);

export { ProjectsSidebar };
export type { ProjectsSidebarProps };
