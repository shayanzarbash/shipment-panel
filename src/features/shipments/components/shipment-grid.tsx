"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type Row,
  type ColumnDef,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useAuthorization } from "@/src/features/auth";
import { useShipments } from "../hooks";
import type { ShipmentStatus } from "@/src/entities";
import {
  formatShipmentPriority,
  formatShipmentStatus,
  useDateTimeFormatter,
  useNumberFormatter,
  useTranslations,
} from "@/src/i18n";
import { useNetworkStatus } from "@/src/shared/network";
import {
  normalizePlainTextInput,
  sanitizeIdentifier,
  toSafeDomId,
  toSafeRelativeUrl,
} from "@/src/shared/security";
import {
  StatusBadge,
  getShipmentPriorityTone,
  getShipmentStatusTone,
} from "@/src/shared/ui";
import { ShipmentGridEmptyState, ShipmentGridErrorState } from "./grid-states";
import type {
  ApiListDto,
  ShipmentDto,
  ShipmentListRequestDto,
  ShipmentSortField,
} from "@/src/types";

const EMPTY_SHIPMENTS: ShipmentDto[] = [];

function createColumns(
  t: ReturnType<typeof useTranslations>,
  dateTimeFormatter: Intl.DateTimeFormat,
  canBulkSelect: boolean,
): ColumnDef<ShipmentDto>[] {
  return [
  ...(canBulkSelect
    ? [
        {
          id: "select",
          header: ({ table }) => (
            <input
              aria-label={t("grid.selectAll")}
              checked={table.getIsAllPageRowsSelected()}
              className="h-4 w-4 rounded border-[#aeb8c5]"
              onChange={table.getToggleAllPageRowsSelectedHandler()}
              type="checkbox"
            />
          ),
          cell: ({ row }) => (
            <input
              aria-label={t("grid.selectShipment", {
                reference: row.original.reference_number,
              })}
              checked={row.getIsSelected()}
              className="h-4 w-4 rounded border-[#aeb8c5]"
              onChange={row.getToggleSelectedHandler()}
              type="checkbox"
            />
          ),
          enableSorting: false,
          size: 52,
        } satisfies ColumnDef<ShipmentDto>,
      ]
    : []),
  {
    id: "referenceNumber",
    accessorKey: "reference_number",
    header: t("grid.columns.reference"),
    cell: ({ row }) => (
      <span className="font-medium text-[#17202a]">
        {row.original.reference_number}
      </span>
    ),
    size: 160,
  },
  {
    id: "status",
    accessorKey: "status",
    header: t("grid.columns.status"),
    cell: ({ row }) => {
      const label = formatShipmentStatus(row.original.status, t);

      return (
        <StatusBadge
          aria-label={t("detail.statusLabel", { status: label })}
          tone={getShipmentStatusTone(row.original.status)}
        >
          {label}
        </StatusBadge>
      );
    },
    size: 150,
  },
  {
    id: "priority",
    accessorKey: "priority",
    header: t("grid.columns.priority"),
    cell: ({ row }) => {
      const label = formatShipmentPriority(row.original.priority, t);

      return (
        <StatusBadge tone={getShipmentPriorityTone(row.original.priority)}>
          {label}
        </StatusBadge>
      );
    },
    size: 120,
  },
  {
    id: "origin",
    header: t("grid.columns.origin"),
    accessorFn: (shipment) => shipment.origin.city ?? shipment.origin.country_code,
    enableSorting: false,
    size: 180,
  },
  {
    id: "destination",
    header: t("grid.columns.destination"),
    accessorFn: (shipment) =>
      shipment.destination.city ?? shipment.destination.country_code,
    enableSorting: false,
    size: 180,
  },
  {
    id: "carrier",
    header: t("grid.columns.carrier"),
    accessorFn: (shipment) => shipment.carrier?.name ?? t("grid.unassigned"),
    enableSorting: false,
    size: 190,
  },
  {
    id: "estimatedDeliveryAt",
    accessorKey: "estimated_delivery_at",
    header: t("grid.columns.eta"),
    cell: ({ row }) =>
      row.original.estimated_delivery_at
        ? dateTimeFormatter.format(new Date(row.original.estimated_delivery_at))
        : t("grid.notScheduled"),
    size: 180,
  },
  ];
}

export function ShipmentGrid() {
  const t = useTranslations();
  const { can } = useAuthorization();
  const { isOffline, isReconnecting } = useNetworkStatus();
  const numberFormatter = useNumberFormatter();
  const dateTimeFormatter = useDateTimeFormatter({
    dateStyle: "medium",
    timeStyle: "short",
  });
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const scrollParentRef = useRef<HTMLDivElement>(null);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [focusedRowIndex, setFocusedRowIndex] = useState(0);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "updatedAt", desc: true },
  ]);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 250,
  });
  const filterRequest = useMemo(
    () => getFilterRequestFromSearchParams(searchParams),
    [searchParams],
  );
  const activeShipmentId = searchParams.get("shipmentId");
  const canBulkSelect = can("shipment:bulk-select");

  useEffect(() => {
    setPagination((current) =>
      current.pageIndex === 0 ? current : { ...current, pageIndex: 0 },
    );
  }, [filterRequest]);

  const request = useMemo<ShipmentListRequestDto>(() => {
    const primarySort = sorting[0];
    const sortDirection: ShipmentListRequestDto["sortDirection"] = primarySort
      ? primarySort.desc
        ? "desc"
        : "asc"
      : undefined;

    return {
      ...filterRequest,
      page: pagination.pageIndex + 1,
      pageSize: pagination.pageSize,
      sortBy: primarySort?.id as ShipmentSortField | undefined,
      sortDirection,
    };
  }, [
    filterRequest,
    pagination.pageIndex,
    pagination.pageSize,
    sorting,
  ]);
  const columns = useMemo<ColumnDef<ShipmentDto>[]>(
    () => createColumns(t, dateTimeFormatter, canBulkSelect),
    [canBulkSelect, dateTimeFormatter, t],
  );

  const shipmentsQuery = useShipments(request);
  const pageInfo = selectPageInfo(shipmentsQuery.data);
  const shipments = selectShipmentRows(shipmentsQuery.data);
  const pageCount = pageInfo?.totalPages ?? -1;

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table exposes non-memoizable table instance methods by design.
  const table = useReactTable({
    data: shipments,
    columns,
    pageCount,
    state: {
      pagination,
      rowSelection,
      sorting,
    },
    enableRowSelection: true,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    manualPagination: true,
    manualSorting: true,
    onPaginationChange: setPagination,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
  });

  const rows = table.getRowModel().rows;
  const columnsTemplate = useMemo(
    () =>
      table
        .getVisibleLeafColumns()
        .map((column) => `${column.getSize()}px`)
        .join(" "),
    [table],
  );
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    estimateSize: () => 52,
    getScrollElement: () => scrollParentRef.current,
    overscan: 8,
  });

  const selectedCount = Object.keys(rowSelection).length;
  const isInitialLoading = shipmentsQuery.isLoading;
  const isEmpty = !isInitialLoading && !shipmentsQuery.isError && rows.length === 0;
  const hasCachedShipments = shipments.length > 0;
  const lastSuccessfulSync =
    shipmentsQuery.dataUpdatedAt > 0
      ? dateTimeFormatter.format(new Date(shipmentsQuery.dataUpdatedAt))
      : undefined;
  const primarySort = sorting[0];
  const sortedColumn = primarySort
    ? table.getAllColumns().find((column) => column.id === primarySort.id)
    : undefined;
  const sortedColumnLabel =
    typeof sortedColumn?.columnDef.header === "string"
      ? sortedColumn.columnDef.header
      : sortedColumn?.id;
  const sortDirectionLabel = primarySort
    ? primarySort.desc
      ? t("grid.sortDescending")
      : t("grid.sortAscending")
    : t("grid.sortNone");
  const sortAnnouncement =
    sortedColumnLabel && primarySort
      ? t("grid.sortAnnouncement", {
          column: sortedColumnLabel,
          direction: sortDirectionLabel,
        })
      : "";

  const openShipment = useCallback(
    (shipment: ShipmentDto) => {
      const safeShipmentId = sanitizeIdentifier(shipment.id);

      if (!safeShipmentId) return;

      const params = new URLSearchParams(searchParams.toString());

      params.set("shipmentId", safeShipmentId);

      const nextUrl = toSafeRelativeUrl(pathname, params.toString());

      if (nextUrl) {
        router.replace(nextUrl, { scroll: false });
      }
    },
    [pathname, router, searchParams],
  );

  const focusRow = useCallback(
    (index: number) => {
      const nextIndex = Math.min(Math.max(index, 0), rows.length - 1);

      setFocusedRowIndex(nextIndex);
      rowVirtualizer.scrollToIndex(nextIndex, { align: "auto" });
      window.setTimeout(() => {
        const rowElementId = getRowElementId(rows[nextIndex]?.id);

        if (rowElementId) {
          document.getElementById(rowElementId)?.focus();
        }
      }, 0);
    },
    [rowVirtualizer, rows],
  );

  useEffect(() => {
    setFocusedRowIndex((current) =>
      rows.length === 0 ? 0 : Math.min(current, rows.length - 1),
    );
  }, [rows.length]);

  useEffect(() => {
    if (canBulkSelect) return;

    setRowSelection({});
  }, [canBulkSelect]);

  return (
    <section
      aria-labelledby="shipment-grid-heading"
      className="flex min-h-[calc(100vh-128px)] flex-col rounded-md border border-[#d8dee6] bg-white"
    >
      <div className="flex flex-col gap-3 border-b border-[#e2e7ee] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2
            id="shipment-grid-heading"
            className="text-base font-semibold text-[#17202a]"
          >
            {t("grid.title")}
          </h2>
          <p className="mt-1 text-sm text-[#5b6675]">
            {pageInfo
              ? t("grid.shipmentsCount", {
                  count: numberFormatter.format(pageInfo.totalItems),
                })
              : t("grid.loadingShipments")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          {canBulkSelect ? (
            <span
              aria-live="polite"
              className="rounded-md border border-[#cfd6df] bg-[#f9fafb] px-3 py-2 text-[#3f4b5a]"
            >
              {t("grid.selected", {
                count: numberFormatter.format(selectedCount),
              })}
            </span>
          ) : null}
          <span
            className="rounded-md border border-[#cfd6df] bg-[#f9fafb] px-3 py-2 text-[#3f4b5a]"
            data-stale={shipmentsQuery.isStale}
          >
            {isOffline && hasCachedShipments
              ? t("network.cachedData")
              : isReconnecting
                ? t("network.reconnecting")
                : shipmentsQuery.isStale
                  ? t("grid.stale")
                  : t("grid.fresh")}
          </span>
          {shipmentsQuery.isFetching ? (
            <span
              aria-live="polite"
              className="rounded-md border border-[#b8c2cf] bg-[#eef2f6] px-3 py-2 text-[#3f4b5a]"
            >
              {t("grid.refreshing")}
            </span>
          ) : null}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {sortAnnouncement}
      </p>

      {isOffline && hasCachedShipments ? (
        <div
          className="border-b border-[#efd79a] bg-[#fff8e8] px-4 py-2 text-sm text-[#6f4e00]"
          role="status"
        >
          {lastSuccessfulSync
            ? t("network.cachedDataWithTime", { date: lastSuccessfulSync })
            : t("network.cachedData")}
        </div>
      ) : null}

      {shipmentsQuery.isError && !(isOffline && hasCachedShipments) ? (
        <ShipmentGridErrorState
          description={
            isOffline ? t("network.noCachedDataDescription") : t("grid.errorDescription")
          }
          isRetryDisabled={isOffline}
          onRetry={() => void shipmentsQuery.refetch()}
          retryLabel={t("grid.retry")}
          title={isOffline ? t("network.noCachedDataTitle") : t("grid.errorTitle")}
        />
      ) : (
        <>
          <div
            ref={scrollParentRef}
            className="relative flex-1 overflow-auto"
            style={{ height: "calc(100vh - 260px)" }}
          >
            <div
              aria-colcount={table.getVisibleLeafColumns().length}
              aria-describedby="shipment-grid-heading"
              aria-rowcount={pageInfo?.totalItems}
              className="min-w-[1212px]"
              role="table"
            >
              <div
                className="sticky top-0 z-10 grid border-b border-[#d8dee6] bg-[#f9fafb]"
                role="row"
                style={{
                  gridTemplateColumns: table
                    .getVisibleLeafColumns()
                    .map((column) => `${column.getSize()}px`)
                    .join(" "),
                }}
              >
                {table.getHeaderGroups()[0]?.headers.map((header) => (
                  <div
                    key={header.id}
                    aria-colindex={header.index + 1}
                    aria-sort={getAriaSort(header.column.getIsSorted())}
                    className="flex h-11 items-center px-3 text-start text-xs font-semibold uppercase tracking-wide text-[#5b6675]"
                    id={`shipment-grid-header-${header.id}`}
                    role="columnheader"
                    style={{ borderInlineEnd: "1px solid #e2e7ee" }}
                  >
                    {header.column.getCanSort() ? (
                      <button
                        className="flex w-full items-center justify-between gap-2 text-start"
                        aria-label={t("grid.sortBy", {
                          column:
                            typeof header.column.columnDef.header === "string"
                              ? header.column.columnDef.header
                              : header.id,
                          direction: getSortDirectionLabel(
                            header.column.getIsSorted(),
                            t,
                          ),
                        })}
                        onClick={header.column.getToggleSortingHandler()}
                        type="button"
                      >
                        <span>
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                        </span>
                        <span aria-hidden="true">
                          {header.column.getIsSorted() === "asc"
                            ? "↑"
                            : header.column.getIsSorted() === "desc"
                              ? "↓"
                              : "↕"}
                        </span>
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </div>
                ))}
              </div>

              {isInitialLoading ? <LoadingRows /> : null}
              {isEmpty ? <EmptyState /> : null}

              {!isInitialLoading && !isEmpty ? (
                <div
                  className="relative"
                  role="rowgroup"
                  style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
                >
                  {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                    const row = rows[virtualRow.index];

                    if (!row) return null;

                    return (
                      <MemoizedShipmentRow
                        key={row.id}
                        columnsTemplate={columnsTemplate}
                        height={virtualRow.size}
                        isActive={activeShipmentId === row.original.id}
                        isFocused={focusedRowIndex === virtualRow.index}
                        isSelectable={canBulkSelect}
                        isSelected={row.getIsSelected()}
                        onFocusRow={focusRow}
                        onOpenShipment={openShipment}
                        pageOffset={pagination.pageIndex * pagination.pageSize}
                        row={row}
                        rowIndex={virtualRow.index}
                        rowCount={pageInfo?.totalItems ?? rows.length}
                        shipment={row.original}
                        transform={`translateY(${virtualRow.start}px)`}
                      />
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>

          <nav
            aria-label={t("grid.pagination")}
            className="flex flex-col gap-3 border-t border-[#e2e7ee] px-4 py-3 text-sm text-[#3f4b5a] md:flex-row md:items-center md:justify-between"
          >
            <div>
              {pageInfo
                ? t("grid.pageOf", {
                    page: numberFormatter.format(pagination.pageIndex + 1),
                    total: numberFormatter.format(pageInfo.totalPages),
                  })
                : t("grid.page", {
                    page: numberFormatter.format(pagination.pageIndex + 1),
                  })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t("grid.rowsPerPage")}
                className="h-9 rounded-md border border-[#cfd6df] bg-white px-2"
                onChange={(event) =>
                  table.setPageSize(Number(event.target.value))
                }
                value={pagination.pageSize}
              >
                {[100, 200, 250, 500].map((pageSize) => (
                  <option key={pageSize} value={pageSize}>
                    {t("grid.rowsOption", {
                      count: numberFormatter.format(pageSize),
                    })}
                  </option>
                ))}
              </select>
              <button
                className="h-9 rounded-md border border-[#cfd6df] px-3 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.previousPage()}
                type="button"
              >
                {t("grid.previous")}
              </button>
              <button
                className="h-9 rounded-md border border-[#cfd6df] px-3 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!table.getCanNextPage()}
                onClick={() => table.nextPage()}
                type="button"
              >
                {t("grid.next")}
              </button>
            </div>
          </nav>
        </>
      )}
    </section>
  );
}

const MemoizedShipmentRow = memo(
  function ShipmentRow({
    columnsTemplate,
    height,
    isActive,
    isFocused,
    isSelectable,
    isSelected,
    onFocusRow,
    onOpenShipment,
    pageOffset,
    row,
    rowCount,
    rowIndex,
    shipment,
    transform,
  }: {
    columnsTemplate: string;
    height: number;
    isActive: boolean;
    isFocused: boolean;
    isSelectable: boolean;
    isSelected: boolean;
    onFocusRow: (index: number) => void;
    onOpenShipment: (shipment: ShipmentDto) => void;
    pageOffset: number;
    row: Row<ShipmentDto>;
    rowCount: number;
    rowIndex: number;
    shipment: ShipmentDto;
    transform: string;
  }) {
    const t = useTranslations();
    const rowPosition = pageOffset + rowIndex + 1;
    const rowLabel = t("grid.rowLabel", {
      reference: shipment.reference_number,
      row: rowPosition,
      total: rowCount,
      status: formatShipmentStatus(shipment.status, t),
      selection: isSelectable
        ? isSelected
          ? t("grid.rowSelected")
          : t("grid.rowNotSelected")
        : t("grid.rowSelectionUnavailable"),
    });
    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.target instanceof HTMLInputElement) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        onFocusRow(rowIndex + 1);
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        onFocusRow(rowIndex - 1);
        return;
      }

      if (event.key === "Home") {
        event.preventDefault();
        onFocusRow(0);
        return;
      }

      if (event.key === "End") {
        event.preventDefault();
        onFocusRow(rowCount - 1);
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        onOpenShipment(shipment);
        return;
      }

      if (event.key === " " && isSelectable) {
        event.preventDefault();
        row.toggleSelected();
      }
    };

    return (
      <div
        aria-label={rowLabel}
        aria-rowindex={rowPosition + 1}
        aria-selected={isSelected}
        className="absolute grid cursor-pointer border-b border-[#eef2f6] bg-white text-sm text-[#2f3b4a] hover:bg-[#f9fafb] data-[active=true]:ring-2 data-[active=true]:ring-inset data-[active=true]:ring-[#476887] data-[selected=true]:bg-[#eef6ff] data-[stale=true]:bg-[#fff8e8]"
        data-active={isActive}
        data-selected={isSelected}
        data-stale={shipment.is_stale}
        id={getRowElementId(row.id)}
        onClick={(event) => {
          if (event.target instanceof HTMLInputElement) return;

          onOpenShipment(shipment);
        }}
        onFocus={() => onFocusRow(rowIndex)}
        onKeyDown={handleKeyDown}
        role="row"
        style={{
          gridTemplateColumns: columnsTemplate,
          height: `${height}px`,
          insetInlineStart: 0,
          transform,
        }}
        tabIndex={isFocused ? 0 : -1}
      >
        {row.getVisibleCells().map((cell) => (
          <div
            key={cell.id}
            aria-colindex={cell.column.getIndex() + 1}
            className="flex items-center overflow-hidden px-3"
            role="cell"
            style={{ borderInlineEnd: "1px solid #f1f4f7" }}
          >
            <span className="truncate">
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </span>
          </div>
        ))}
      </div>
    );
  },
  (previous, next) =>
    previous.shipment === next.shipment &&
        previous.isActive === next.isActive &&
        previous.isFocused === next.isFocused &&
        previous.isSelectable === next.isSelectable &&
    previous.isSelected === next.isSelected &&
    previous.pageOffset === next.pageOffset &&
    previous.rowCount === next.rowCount &&
    previous.rowIndex === next.rowIndex &&
    previous.transform === next.transform &&
    previous.height === next.height &&
    previous.columnsTemplate === next.columnsTemplate,
);

function LoadingRows() {
  const t = useTranslations();

  return (
    <div aria-label={t("grid.loadingShipments")} className="grid gap-0">
      {Array.from({ length: 12 }, (_, rowIndex) => (
        <div key={rowIndex} className="grid grid-cols-8 border-b border-[#eef2f6]">
          {Array.from({ length: 8 }, (_, columnIndex) => (
            <div key={columnIndex} className="px-3 py-5">
              <div
                className="h-3 rounded bg-[#e2e7ee]"
                style={{
                  width: `${80 - ((rowIndex + columnIndex) % 5) * 9}%`,
                }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  const t = useTranslations();

  return (
    <ShipmentGridEmptyState
      description={t("grid.emptyDescription")}
      title={t("grid.emptyTitle")}
    />
  );
}

function selectShipmentRows(
  data: ApiListDto<ShipmentDto> | undefined,
): ShipmentDto[] {
  return data?.items ?? EMPTY_SHIPMENTS;
}

function selectPageInfo(data: ApiListDto<ShipmentDto> | undefined) {
  return data?.pageInfo;
}

function getFilterRequestFromSearchParams(
  searchParams: URLSearchParams,
): Partial<ShipmentListRequestDto> {
  const status = searchParams.get("status");
  const exception = searchParams.get("exception");

  return {
    search: getOptionalSearchParam(searchParams, "search"),
    port: getOptionalSearchParam(searchParams, "port"),
    voyage: getOptionalSearchParam(searchParams, "voyage"),
    exception: isExceptionFilter(exception) ? exception : undefined,
    statuses: isShipmentStatus(status) ? [status] : undefined,
  };
}

function getOptionalSearchParam(
  searchParams: URLSearchParams,
  key: string,
): string | undefined {
  const value = normalizePlainTextInput(searchParams.get(key) ?? "", 80);

  return value || undefined;
}

function isExceptionFilter(
  value: string | null,
): value is NonNullable<ShipmentListRequestDto["exception"]> {
  return value === "open" || value === "resolved" || value === "none";
}

function isShipmentStatus(value: string | null): value is ShipmentStatus {
  return (
    value === "draft" ||
    value === "booked" ||
    value === "pending_pickup" ||
    value === "in_transit" ||
    value === "at_hub" ||
    value === "out_for_delivery" ||
    value === "delivered" ||
    value === "cancelled" ||
    value === "returned" ||
    value === "delayed" ||
    value === "exception"
  );
}

function getRowElementId(rowId: string | undefined): string | undefined {
  if (!rowId) return undefined;

  try {
    return toSafeDomId("shipment-grid-row", rowId);
  } catch {
    return undefined;
  }
}

function getAriaSort(
  sortState: false | "asc" | "desc",
): "ascending" | "descending" | "none" {
  if (sortState === "asc") return "ascending";
  if (sortState === "desc") return "descending";

  return "none";
}

function getSortDirectionLabel(
  sortState: false | "asc" | "desc",
  t: ReturnType<typeof useTranslations>,
): string {
  if (sortState === "asc") return t("grid.sortAscending");
  if (sortState === "desc") return t("grid.sortDescending");

  return t("grid.sortNone");
}
