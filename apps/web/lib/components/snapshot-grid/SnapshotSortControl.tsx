"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { SnapshotSort, SnapshotSortDirection } from "@ovr/api/contracts/snapshots";
import { Button } from "@ovr/ui/components/button";
import { ButtonGroup } from "@ovr/ui/components/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@ovr/ui/components/dropdown-menu";
import {
  ArrowDownWideNarrowIcon,
  ArrowUpNarrowWideIcon,
  Icon,
  type LucideIcon,
} from "@ovr/ui/components/icon";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ovr/ui/components/select";
import { Skeleton } from "@ovr/ui/components/skeleton";

type SortOption = {
  value: SnapshotSort;
  label: string;
  initialDirection: SnapshotSortDirection;
};

const SORT_OPTIONS: Record<SnapshotSort, SortOption> = {
  status: { value: "status", label: "status", initialDirection: "asc" },
  name: { value: "name", label: "alphabetical", initialDirection: "asc" },
  duration: { value: "duration", label: "duration", initialDirection: "desc" },
};

type DirectionOption = {
  value: SnapshotSortDirection;
  label: string;
  icon: LucideIcon;
};

const DIRECTION_OPTIONS: Record<SnapshotSortDirection, DirectionOption> = {
  asc: { value: "asc", label: "ascending", icon: ArrowUpNarrowWideIcon },
  desc: { value: "desc", label: "descending", icon: ArrowDownWideNarrowIcon },
};

const DEFAULT_SORT_OPTIONS: SnapshotSort[] = ["status", "name", "duration"];
const DEFAULT_DIRECTION: SnapshotSortDirection = "asc";

type SortControlProps = {
  sortOptions: SortOption[];
  sortOption: SortOption;
  directionOption: DirectionOption;
  onSortChange: (sort: SnapshotSort) => void;
  onDirectionChange: (sortDirection: SnapshotSortDirection) => void;
};

const SortButtonGroup = ({
  sortOptions,
  sortOption,
  directionOption,
  onSortChange,
  onDirectionChange,
}: SortControlProps) => (
  <ButtonGroup aria-label="sort">
    <Select
      items={sortOptions}
      value={sortOption.value}
      onValueChange={(sort) => (sort ? onSortChange(sort) : undefined)}
    >
      <SelectTrigger
        aria-label={`sort by ${sortOption.label}`}
        className="gap-3 bg-transparent font-medium"
      >
        <span className="text-badge font-semibold tracking-label text-ovr-fg-tertiary uppercase">
          sort
        </span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false}>
        {sortOptions.map(({ value, label }) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    <Button
      variant="outline"
      color="neutral"
      size="icon"
      aria-label={directionOption.label}
      title={directionOption.label}
      onClick={() => onDirectionChange(directionOption.value === "asc" ? "desc" : "asc")}
    >
      <Icon icon={directionOption.icon} />
    </Button>
  </ButtonGroup>
);

const SortMenuButton = ({
  sortOptions,
  sortOption,
  directionOption,
  onSortChange,
  onDirectionChange,
}: SortControlProps) => (
  <DropdownMenu>
    <DropdownMenuTrigger
      render={
        <Button
          variant="outline"
          color="neutral"
          size="icon"
          aria-label={`sort by ${sortOption.label}, ${directionOption.label}`}
        />
      }
    >
      <Icon icon={directionOption.icon} />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-auto whitespace-nowrap">
      <DropdownMenuRadioGroup value={sortOption.value} onValueChange={onSortChange}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>sort by</DropdownMenuLabel>
          {sortOptions.map(({ value, label }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuRadioGroup>
      <DropdownMenuSeparator />
      <DropdownMenuRadioGroup value={directionOption.value} onValueChange={onDirectionChange}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>order</DropdownMenuLabel>
          {Object.values(DIRECTION_OPTIONS).map(({ value, label }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);

type SnapshotSortControlProps = {
  sortOptions?: SnapshotSort[];
  defaultSort?: SnapshotSort;
  sort?: SnapshotSort;
  sortDirection?: SnapshotSortDirection;
};

export const SnapshotSortControl = ({
  sortOptions = DEFAULT_SORT_OPTIONS,
  defaultSort = "status",
  sort = defaultSort,
  sortDirection = DEFAULT_DIRECTION,
}: SnapshotSortControlProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const commit = (nextSort: SnapshotSort, nextDirection: SnapshotSortDirection) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("sort");
    params.delete("sortDirection");

    if (nextSort !== defaultSort) {
      params.set("sort", nextSort);
    }
    if (nextDirection !== DEFAULT_DIRECTION) {
      params.set("sortDirection", nextDirection);
    }

    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const controlProps: SortControlProps = {
    sortOptions: sortOptions.map((value) => SORT_OPTIONS[value]),
    sortOption: SORT_OPTIONS[sort],
    directionOption: DIRECTION_OPTIONS[sortDirection],
    onSortChange: (nextSort) => commit(nextSort, SORT_OPTIONS[nextSort].initialDirection),
    onDirectionChange: (nextDirection) => commit(sort, nextDirection),
  };

  return (
    <>
      <div className="hidden lg:block">
        <SortButtonGroup {...controlProps} />
      </div>
      <div className="lg:hidden">
        <SortMenuButton {...controlProps} />
      </div>
    </>
  );
};

export const SnapshotSortControlSkeleton = () => (
  <Skeleton className="size-8 shrink-0 rounded-md lg:w-40" />
);
