"use client";

import {
  useTable,
  tableFeatures,
  createColumnHelper,
  rowSelectionFeature,
} from "@tanstack/react-table";
import { useTanStackTableDevtools } from "@tanstack/react-table-devtools";
import { useVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import { useEffect, useMemo, useState } from "react";
import { useInView } from "react-intersection-observer";

import { type UserSchema } from "@ovr/api/contracts/users";
import { Badge, BadgeSkeleton } from "@ovr/ui/components/badge";
import { ButtonSkeleton } from "@ovr/ui/components/button";
import { Checkbox } from "@ovr/ui/components/checkbox";
import { ChevronDownIcon, Icon } from "@ovr/ui/components/icon";
import { Skeleton } from "@ovr/ui/components/skeleton";
import {
  Table,
  TableContainer,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableEmpty,
} from "@ovr/ui/components/table";

import { CopyButton } from "@/lib/components/copy-button/CopyButton";

import { toRole } from "./role";
import { RoleActions } from "./RoleActions";
import { UsersTableBulkActions } from "./UsersTableBulkActions";

const ESTIMATED_ROW_HEIGHT = 41;
const OVERSCAN_ROWS = 10;

const STATUS_COLORS = {
  active: "green",
  deactivated: "red",
  invited: "gray",
} as const satisfies Record<UserSchema["status"], string>;

const features = tableFeatures({ rowSelectionFeature });
const columnHelper = createColumnHelper<typeof features, UserSchema>();

type UsersTableProps = {
  data: UserSchema[];
  currentUserId: string;
  search?: string;
  readOnly?: boolean;
  // Renders each column's skeleton in place of its cells, for the loading state.
  loading?: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
};

export const UsersTable = ({
  data,
  currentUserId,
  search,
  readOnly = false,
  loading = false,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: UsersTableProps) => {
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const { ref: sentinelRef, inView } = useInView({
    root: scrollElement,
    rootMargin: "200px",
    skip: !hasNextPage,
  });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      onLoadMore();
    }
  }, [inView, hasNextPage, isFetchingNextPage, onLoadMore]);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: "select",
          meta: {
            className: "w-7",
            skeleton: <Skeleton className="size-3.5 rounded-lg" />,
          },
          cell: ({ row }) =>
            row.getCanSelect() ? (
              <Checkbox
                aria-label={`select ${row.original.name}`}
                checked={row.getIsSelected()}
                onCheckedChange={(checked) => row.toggleSelected(checked)}
              />
            ) : null,
        }),
        columnHelper.accessor("name", {
          header: "Name",
          meta: { className: "truncate", skeleton: <Skeleton className="h-4 w-24" /> },
          cell: ({ getValue }) => <span title={getValue()}>{getValue()}</span>,
        }),
        columnHelper.accessor("email", {
          header: "Email",
          meta: { className: "truncate", skeleton: <Skeleton className="h-4 w-40" /> },
          cell: ({ getValue }) => <span title={getValue()}>{getValue()}</span>,
        }),
        columnHelper.accessor("role", {
          header: "Role",
          meta: {
            className: "w-36",
            skeleton: (
              <ButtonSkeleton size="sm" className="w-full justify-between">
                member
                <Icon icon={ChevronDownIcon} size={12} />
              </ButtonSkeleton>
            ),
          },
          cell: ({ row }) => (
            <RoleActions
              userId={row.original.id}
              name={row.original.name}
              role={toRole(row.original.role)}
              disabled={
                readOnly || row.original.status !== "active" || row.original.id === currentUserId
              }
            />
          ),
        }),
        columnHelper.accessor("status", {
          header: "Status",
          meta: { className: "w-28 text-center", skeleton: <BadgeSkeleton className="w-14" /> },
          cell: ({ getValue }) => <Badge color={STATUS_COLORS[getValue()]}>{getValue()}</Badge>,
        }),
        columnHelper.display({
          id: "actions",
          meta: { className: "w-36 text-center" },
          cell: ({ row }) =>
            row.original.status === "invited" ? (
              <CopyButton text={row.original.invitationUrl}>copy invite</CopyButton>
            ) : null,
        }),
      ]),
    [currentUserId, readOnly],
  );

  const table = useTable({
    key: "users-table",
    columns,
    data,
    features,
    getRowId: (row) => row.id,
    enableRowSelection: (row) =>
      row.original.status === "invited" || (!readOnly && row.original.id !== currentUserId),
  });

  useTanStackTableDevtools(table);

  const selectedUsers = table.getSelectedRowModel().rows.map((row) => row.original);
  const columnCount = table.getAllLeafColumns().length;
  const rows = table.getRowModel().rows;

  const [bodyElement, setBodyElement] = useState<HTMLTableSectionElement | null>(null);
  // Until the scroll container has a height (before layout, or with no layout at all, as in
  // tests), every row renders.
  const virtualized = Boolean(scrollElement?.clientHeight) && !loading && rows.length > 0;

  // Where the table body starts inside the scroll container, below the sticky header. The body's
  // own offsetTop is relative to the table, so measure it against the scroll container instead.
  const scrollMargin =
    scrollElement && bodyElement
      ? bodyElement.getBoundingClientRect().top -
        scrollElement.getBoundingClientRect().top +
        scrollElement.scrollTop
      : 0;

  const virtualizer = useVirtualizer({
    count: virtualized ? rows.length + (hasNextPage ? 1 : 0) : 0,
    getScrollElement: () => scrollElement,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    getItemKey: (index) => rows[index]?.id ?? "loading",
    scrollMargin,
    overscan: OVERSCAN_ROWS,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const firstVirtualItem = virtualItems[0];
  const lastVirtualItem = virtualItems.at(-1);
  const paddingTop = firstVirtualItem ? firstVirtualItem.start - scrollMargin : 0;
  const paddingBottom = lastVirtualItem
    ? virtualizer.getTotalSize() - (lastVirtualItem.end - scrollMargin)
    : 0;

  const renderRow = (row: (typeof rows)[number], virtualItem?: VirtualItem) => (
    <TableRow
      key={row.id}
      data-index={virtualItem?.index}
      ref={virtualItem ? virtualizer.measureElement : undefined}
      data-state={row.getIsSelected() ? "selected" : undefined}
    >
      {row.getAllCells().map((cell) => (
        <TableCell key={cell.id} className={cell.column.columnDef.meta?.className}>
          {loading ? cell.column.columnDef.meta?.skeleton : <table.FlexRender cell={cell} />}
        </TableCell>
      ))}
    </TableRow>
  );

  const renderLoadingRow = (virtualItem?: VirtualItem) => (
    <TableRow
      key="loading"
      data-index={virtualItem?.index}
      ref={(node) => {
        sentinelRef(node);
        if (virtualItem) {
          virtualizer.measureElement(node);
        }
      }}
      aria-hidden
    >
      {table.getAllLeafColumns().map((column) => (
        <TableCell key={column.id} className={column.columnDef.meta?.className}>
          {column.columnDef.meta?.skeleton}
        </TableCell>
      ))}
    </TableRow>
  );

  const renderBody = () => {
    if (rows.length === 0) {
      return (
        <TableEmpty colSpan={columnCount}>
          {search ? `no users found matching "${search}"` : "no users found"}
        </TableEmpty>
      );
    }

    if (!virtualized) {
      return (
        <>
          {rows.map((row) => renderRow(row))}
          {!loading && hasNextPage ? renderLoadingRow() : null}
        </>
      );
    }

    // Spacer rows stand in for the rows scrolled out of view, so the table keeps its full height
    // and the browser still lays out its columns.
    return (
      <>
        {paddingTop > 0 ? <tr aria-hidden style={{ height: paddingTop }} /> : null}
        {virtualItems.map((virtualItem) => {
          const row = rows[virtualItem.index];
          return row ? renderRow(row, virtualItem) : renderLoadingRow(virtualItem);
        })}
        {paddingBottom > 0 ? <tr aria-hidden style={{ height: paddingBottom }} /> : null}
      </>
    );
  };

  return (
    <TableContainer
      ref={setScrollElement}
      aria-hidden={loading || undefined}
      data-scroll-restoration-id="users-table"
      className="min-h-0 overflow-auto"
    >
      {/* A fixed layout keeps the columns from resizing as rows scroll in and out of view. */}
      <Table className="min-w-208 table-fixed">
        <TableHeader className="sticky top-0 z-10">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan}
                  className={header.column.columnDef.meta?.className}
                >
                  {!header.isPlaceholder && <table.FlexRender header={header} />}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody ref={setBodyElement}>{renderBody()}</TableBody>
        {selectedUsers.length > 0 && (
          <TableFooter className="sticky bottom-0 z-10">
            <TableRow className="h-auto">
              <TableCell colSpan={columnCount} className="py-2">
                <UsersTableBulkActions
                  users={selectedUsers}
                  onRemovedAction={() => table.resetRowSelection()}
                />
              </TableCell>
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </TableContainer>
  );
};

// Only the ids are read while loading; every cell shows its column's skeleton instead.
const SKELETON_ROWS = Array.from({ length: 3 }, (_, index) => ({
  id: `skeleton-${index}`,
})) as UserSchema[];

const noop = () => {};

export const UsersTableSkeleton = () => (
  <UsersTable
    data={SKELETON_ROWS}
    currentUserId=""
    readOnly
    loading
    hasNextPage={false}
    isFetchingNextPage={false}
    onLoadMore={noop}
  />
);
