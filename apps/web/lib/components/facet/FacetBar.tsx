"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Popover, PopoverContent } from "@ovr/ui/components/popover";
import { Skeleton } from "@ovr/ui/components/skeleton";

import { FacetMenuButton, type FacetMenuItem } from "./FacetMenuButton";
import { FacetOptionsList, type FacetOption } from "./FacetOptionsList";
import { FacetTrigger } from "./FacetTrigger";
import { formatFacetValueLabel } from "./formatFacetValueLabel";

export type FacetContentProps = {
  selected: string[];
  onApply: (next: string[]) => void;
  onClear: () => void;
};

export type FacetConfig = {
  param: string;
  label: string;
  // Bounded set of options loaded up front. Also powers the hide-when-<=1 check,
  // so async facets still pass a first page here even though the popover searches.
  options: FacetOption<string>[];
  selected: string[];
  minOptions?: number;
  // Shows a search field that filters `options` client-side. Ignored with `renderContent`.
  searchable?: boolean;
  // Labels a selected value on the trigger when it isn't among `options`, e.g. an
  // async facet value from beyond the first page.
  formatLabel?: (value: string) => string;
  // Overrides the default FacetOptionsList body, e.g. for a facet whose options
  // are searched against the server rather than filtered client-side.
  renderContent?: (props: FacetContentProps) => React.ReactNode;
};

type ResolvedFacet = FacetConfig & { onApply: (next: string[]) => void };

const FacetBody = ({
  options,
  selected,
  searchable,
  renderContent,
  onApply,
  onClear,
}: {
  options: FacetOption<string>[];
  selected: string[];
  searchable?: boolean;
  renderContent?: (props: FacetContentProps) => React.ReactNode;
  onApply: (next: string[]) => void;
  onClear: () => void;
}) =>
  renderContent ? (
    renderContent({ selected, onApply, onClear })
  ) : (
    <FacetOptionsList
      options={options}
      selected={selected}
      searchable={searchable}
      onApply={onApply}
      onClear={onClear}
    />
  );

const FacetPopover = ({
  label,
  options,
  selected,
  formatLabel = (value) => value,
  searchable,
  renderContent,
  onApply,
}: ResolvedFacet) => {
  const [open, setOpen] = useState(false);
  const labelByValue = new Map(options.map((option) => [option.value, option.label]));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <FacetTrigger
        label={label}
        valueLabel={formatFacetValueLabel(
          selected.map((value) => labelByValue.get(value) ?? formatLabel(value)),
        )}
        active={selected.length > 0}
      />
      <PopoverContent>
        <FacetBody
          options={options}
          selected={selected}
          searchable={searchable}
          renderContent={renderContent}
          onApply={(next) => {
            onApply(next);
            setOpen(false);
          }}
          onClear={() => {
            onApply([]);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
};

const toMenuItem = ({
  param,
  label,
  options,
  selected,
  searchable,
  renderContent,
  onApply,
}: ResolvedFacet): FacetMenuItem => ({
  key: param,
  label,
  active: selected.length > 0,
  content: (close) => (
    <FacetBody
      options={options}
      selected={selected}
      searchable={searchable}
      renderContent={renderContent}
      onApply={(next) => {
        onApply(next);
        close();
      }}
      onClear={() => {
        onApply([]);
        close();
      }}
    />
  ),
});

type FacetBarProps = {
  facets: FacetConfig[];
  className?: string;
};

export const FacetBar = ({ facets, className }: FacetBarProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const commit = (param: string, values: string[]) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete(param);
    values.forEach((value) => params.append(param, value));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const visibleFacets = facets
    .filter((facet) => facet.options.length >= (facet.minOptions ?? 2))
    .map((facet) => ({ ...facet, onApply: (next: string[]) => commit(facet.param, next) }));

  if (visibleFacets.length === 0) {
    return null;
  }

  return (
    <div className={className}>
      <div className="hidden items-center gap-2 lg:flex">
        {visibleFacets.map((facet) => (
          <FacetPopover key={facet.param} {...facet} />
        ))}
      </div>
      <div className="lg:hidden">
        <FacetMenuButton facets={visibleFacets.map(toMenuItem)} />
      </div>
    </div>
  );
};

type FacetBarSkeletonProps = {
  facets?: number;
  className?: string;
};

export const FacetBarSkeleton = ({ facets = 3, className }: FacetBarSkeletonProps) => (
  <div className={className}>
    <div className="hidden items-center gap-2 lg:flex">
      {Array.from({ length: facets }, (_, i) => (
        <Skeleton key={i} className="h-8 w-28 rounded-md" />
      ))}
    </div>
    <div className="lg:hidden">
      <Skeleton className="size-8 rounded-md" />
    </div>
  </div>
);
