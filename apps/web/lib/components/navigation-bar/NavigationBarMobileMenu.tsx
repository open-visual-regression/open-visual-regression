"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

import type { BuildSchema } from "@ovr/api/contracts/builds";
import type { ProjectDto } from "@ovr/api/contracts/projects";
import { Button } from "@ovr/ui/components/button";
import { Icon, MenuIcon, XIcon } from "@ovr/ui/components/icon";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@ovr/ui/components/sheet";

import { ProjectsSidebarLinks } from "@/lib/components/sidebar/ProjectsSidebarLinks";
import { RecentBuildsSidebarLinks } from "@/lib/components/sidebar/RecentBuildsSidebarLinks";
import { SettingsSidebarLinks } from "@/lib/components/sidebar/SettingsSidebarLinks";

const getSection = (pathname: string) => {
  if (pathname.startsWith("/settings")) {
    return "settings";
  }

  const isProjectsPath =
    pathname === "/" ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/builds") ||
    pathname.startsWith("/snapshots");

  return isProjectsPath ? "projects" : null;
};

type NavigationBarMobileMenuProps = {
  role: string | null | undefined;
  projects: Pick<ProjectDto, "id" | "name">[];
  projectsTotal: number;
  builds: BuildSchema[];
};

const NavigationBarMobileMenu = ({
  role,
  projects,
  projectsTotal,
  builds,
}: NavigationBarMobileMenuProps) => {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const section = getSection(pathname);

  if (!section) {
    return null;
  }

  const onNavigate = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={<Button variant="ghost" color="neutral" size="icon-sm" className="md:hidden" />}
        aria-label={`Open ${section} navigation`}
      >
        <Icon icon={MenuIcon} size={14} />
      </SheetTrigger>
      <SheetContent side="left" className="gap-0 bg-background p-0" showCloseButton={false}>
        <SheetTitle className="sr-only">{section} navigation</SheetTitle>
        <div className="flex shrink-0 justify-end px-2 pt-2">
          <SheetClose
            render={<Button variant="ghost" color="neutral" size="icon-sm" />}
            aria-label={`Close ${section} navigation`}
          >
            <Icon icon={XIcon} size={14} />
          </SheetClose>
        </div>
        {section === "settings" ? (
          <SettingsSidebarLinks role={role} onNavigate={onNavigate} />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <RecentBuildsSidebarLinks builds={builds} onNavigate={onNavigate} />
            <ProjectsSidebarLinks
              projects={projects}
              total={projectsTotal}
              onNavigate={onNavigate}
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export { NavigationBarMobileMenu };
export type { NavigationBarMobileMenuProps };
