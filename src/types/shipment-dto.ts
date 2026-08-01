import type {
  ExceptionSeverity,
  ExceptionStatus,
  ExceptionType,
  ShipmentId,
  ShipmentPriority,
  ShipmentStatus,
  ShipmentTransportMode,
} from "@/src/entities/shipment";
import type { PaginationFilters, ShipmentSortField, SortDirection } from "./filters";

export interface ShipmentLocationDto {
  name: string;
  address_line_1?: string;
  address_line_2?: string;
  city?: string;
  region?: string;
  postal_code?: string;
  country_code: string;
  latitude?: number;
  longitude?: number;
}

export interface ShipmentPartyDto {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

export interface ShipmentStopDto {
  id: string;
  sequence: number;
  type: "pickup" | "handoff" | "delivery";
  location: ShipmentLocationDto;
  planned_at?: string;
  estimated_at?: string;
  actual_at?: string;
}

export interface ShipmentMilestoneDto {
  id: string;
  label: string;
  occurred_at: string;
  location?: ShipmentLocationDto;
  source: "carrier" | "system" | "user" | "integration";
}

export interface ShipmentDto {
  id: string;
  reference_number: string;
  voyage_number?: string;
  status: ShipmentStatus;
  priority: ShipmentPriority;
  transport_mode: ShipmentTransportMode;
  origin: ShipmentLocationDto;
  destination: ShipmentLocationDto;
  shipper?: ShipmentPartyDto;
  consignee?: ShipmentPartyDto;
  carrier?: ShipmentPartyDto;
  stops: ShipmentStopDto[];
  milestones: ShipmentMilestoneDto[];
  exception_ids: string[];
  created_at: string;
  updated_at: string;
  estimated_delivery_at?: string;
  delivered_at?: string;
  is_stale?: boolean;
  stale_reason?: string;
  last_event_sequence?: number;
  reconciled_at?: string;
}

export interface ExceptionDto {
  id: string;
  shipment_id: string;
  type: ExceptionType;
  status: ExceptionStatus;
  severity: ExceptionSeverity;
  title: string;
  description?: string;
  occurred_at: string;
  resolved_at?: string;
  assigned_to_user_id?: string;
  created_at: string;
  updated_at: string;
}

export interface ShipmentListRequestDto extends PaginationFilters {
  cursor?: string;
  limit?: number;
  search?: string;
  port?: string;
  voyage?: string;
  exception?: "open" | "resolved" | "none";
  statuses?: ShipmentStatus[];
  priorities?: ShipmentPriority[];
  transportModes?: ShipmentTransportMode[];
  originCountryCodes?: string[];
  destinationCountryCodes?: string[];
  carrierIds?: string[];
  customerIds?: string[];
  hasOpenExceptions?: boolean;
  sortBy?: ShipmentSortField;
  sortDirection?: SortDirection;
}

export interface ShipmentEventsRequestDto extends PaginationFilters {
  cursor?: string;
  limit?: number;
  since?: string;
}

export interface ResolveExceptionRequestDto {
  exceptionId: string;
  shipmentId: ShipmentId;
  resolutionNote?: string;
}

export interface ResolveExceptionResponseDto {
  exception: ExceptionDto;
}

export interface ExceptionListRequestDto extends PaginationFilters {
  search?: string;
  shipmentIds?: string[];
  types?: ExceptionType[];
  statuses?: ExceptionStatus[];
  severities?: ExceptionSeverity[];
  assignedToUserIds?: string[];
  sortBy?: "severity" | "status" | "type" | "occurredAt" | "createdAt" | "updatedAt";
  sortDirection?: SortDirection;
}

export interface CreateShipmentRequestDto {
  reference_number: string;
  priority: ShipmentPriority;
  transport_mode: ShipmentTransportMode;
  origin: ShipmentLocationDto;
  destination: ShipmentLocationDto;
  shipper?: ShipmentPartyDto;
  consignee?: ShipmentPartyDto;
  carrier?: ShipmentPartyDto;
  stops?: ShipmentStopDto[];
  estimated_delivery_at?: string;
}

export interface UpdateShipmentRequestDto {
  status?: ShipmentStatus;
  priority?: ShipmentPriority;
  carrier?: ShipmentPartyDto;
  stops?: ShipmentStopDto[];
  estimated_delivery_at?: string;
}

export interface CreateExceptionRequestDto {
  shipment_id: string;
  type: ExceptionType;
  severity: ExceptionSeverity;
  title: string;
  description?: string;
  assigned_to_user_id?: string;
}

export interface UpdateExceptionRequestDto {
  status?: ExceptionStatus;
  severity?: ExceptionSeverity;
  title?: string;
  description?: string;
  assigned_to_user_id?: string;
}
