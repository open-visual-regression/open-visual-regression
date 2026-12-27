"use client";

import Link from "next/link";

import { Button } from "@ovr/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@ovr/ui/components/dropdown-menu";
import { EllipsisIcon, Icon } from "@ovr/ui/components/icon";
import { cn } from "@ovr/ui/lib/utils";

import { OVERVIEW_LINKS } from "./overviewLinks";

type OverviewLinksMenuProps = {
  className?: string;
};

export const OverviewLinksMenu = ({ className }: OverviewLinksMenuProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          variant="outline"
          color="neutral"
          size="icon"
          className={cn("shrink-0", className)}
        />
      }
      aria-label="more overview links"
    >
      <Icon icon={EllipsisIcon} />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-auto whitespace-nowrap">
      {OVERVIEW_LINKS.map(({ href, icon, label }) => (
        <DropdownMenuItem key={href} render={<Link href={href} />}>
          <Icon icon={icon} />
          {label}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
