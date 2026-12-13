"use client";

import { useQueries } from "@tanstack/react-query";
import { usePathname } from "next/navigation";

import { orpc } from "@/lib/orpc/client";

import {
  formatBreadcrumbResourceLabel,
  getBreadcrumbQueryOptions,
  getBreadcrumbResourceHref,
  getBreadcrumbTrail,
  toPathSegments,
} from "./getBreadcrumbTrail";
import { NavigationBarBreadcrumb } from "./NavigationBarBreadcrumb";

const NavigationBarBreadcrumbContainer = () => {
  const trail = getBreadcrumbTrail(toPathSegments(usePathname()));
  const resolvable = trail.flatMap(({ segment, resource }, position) =>
    resource ? [{ position, segment, resource }] : [],
  );

  const results = useQueries({
    queries: resolvable.map(({ segment, resource }) =>
      getBreadcrumbQueryOptions(orpc, segment, resource),
    ),
  });

  const resultsByPosition = new Map(
    resolvable.map(({ position }, index) => [position, results[index]]),
  );

  const segments = trail.flatMap(({ label, href, resource }, position) => {
    const result = resultsByPosition.get(position);

    // Without the build there is no commit to link to, so leave the commit out rather than
    // showing a crumb that goes nowhere.
    if (resource === "commit" && result?.isError) {
      return [];
    }

    const data = result?.data;

    return [
      {
        label: resource && data ? formatBreadcrumbResourceLabel(resource, data) : label,
        href: (resource && data ? getBreadcrumbResourceHref(resource, data) : undefined) ?? href,
        isPending: result?.isPending ?? false,
      },
    ];
  });

  return <NavigationBarBreadcrumb segments={segments} />;
};

export { NavigationBarBreadcrumbContainer };
