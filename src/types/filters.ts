import type {
  ExceptionSeverity,
  ExceptionStatus,
  ExceptionType,
  ShipmentPriority,
  ShipmentStatus,
  ShipmentTransportMode,
} from "@/src/entities/shipment";

export type SortDirection = "asc" | "desc";

export interface DateRangeFilter {
  from?: string;
  to?: string;
}

export interface PaginationFilters {
  page: number;
  pageSize: number;
}

export interface SortFilter<TField extends string = string> {
  field: TField;
  direction: SortDirection;
}

export interface ShipmentFilters extends PaginationFilters {
  query?: string;
  statuses?: ShipmentStatus[];
  priorities?: ShipmentPriority[];
  transportModes?: ShipmentTransportMode[];
  originCountryCodes?: string[];
  destinationCountryCodes?: string[];
  carrierIds?: string[];
  customerIds?: string[];
  createdAt?: DateRangeFilter;
  estimatedDeliveryAt?: DateRangeFilter;
  hasOpenExceptions?: boolean;
  sort?: SortFilter<ShipmentSortField>;
}

export type ShipmentSortField =
  | "referenceNumber"
  | "status"
  | "priority"
  | "transportMode"
  | "createdAt"
  | "updatedAt"
  | "estimatedDeliveryAt";

export interface ExceptionFilters extends PaginationFilters {
  query?: string;
  shipmentIds?: string[];
  types?: ExceptionType[];
  statuses?: ExceptionStatus[];
  severities?: ExceptionSeverity[];
  occurredAt?: DateRangeFilter;
  assignedToUserIds?: string[];
  sort?: SortFilter<ExceptionSortField>;
}

export type ExceptionSortField =
  | "severity"
  | "status"
  | "type"
  | "occurredAt"
  | "createdAt"
  | "updatedAt";
