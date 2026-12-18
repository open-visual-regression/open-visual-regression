"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { orpc } from "@/lib/orpc/client";

import { FacetAsyncOptionsList } from "./FacetAsyncOptionsList";
import { type FacetOption } from "./FacetOptionsList";

const PROJECT_SEARCH_LIMIT = 100;

type ProjectFacetContentProps = {
  // The projects the page loaded up front, used to label selected projects by name.
  options: FacetOption<string>[];
  selected: string[];
  onApply: (next: string[]) => void;
  onClear: () => void;
};

export const ProjectFacetContent = ({
  options,
  selected,
  onApply,
  onClear,
}: ProjectFacetContentProps) => {
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    ...orpc.projects.list.queryOptions({
      input: { search: search || undefined, limit: PROJECT_SEARCH_LIMIT },
    }),
    placeholderData: keepPreviousData,
  });

  const results = (data?.projects ?? []).map((project) => ({
    value: project.id,
    label: project.name,
  }));
  // Values are project ids, so selected projects are labelled with their names.
  const labelById = new Map([...options, ...results].map((option) => [option.value, option.label]));

  return (
    <FacetAsyncOptionsList
      options={results}
      selected={selected}
      isLoading={isLoading}
      onSearchChange={setSearch}
      onApply={onApply}
      onClear={onClear}
      formatLabel={(id) => labelById.get(id) ?? id}
    />
  );
};
