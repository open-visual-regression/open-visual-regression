"use client";

import { useState } from "react";

import { FacetAsyncOptionsList } from "./FacetAsyncOptionsList";
import { type FacetOption } from "./FacetOptionsList";

type ProjectFacetContentProps = {
  options: FacetOption<string>[];
  selected: string[];
  onApply: (next: string[]) => void;
  onClear: () => void;
};

// Searches the projects the page already loaded by name. Values are project ids, so selected
// projects are labelled with their names.
export const ProjectFacetContent = ({
  options,
  selected,
  onApply,
  onClear,
}: ProjectFacetContentProps) => {
  const [search, setSearch] = useState("");

  const labelById = new Map(options.map((option) => [option.value, option.label]));
  const matches = options.filter((option) =>
    option.label.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <FacetAsyncOptionsList
      options={matches}
      selected={selected}
      isLoading={false}
      onSearchChange={setSearch}
      onApply={onApply}
      onClear={onClear}
      formatLabel={(id) => labelById.get(id) ?? id}
    />
  );
};
