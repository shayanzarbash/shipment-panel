import type { ShipmentId } from "./shipment";

export type ExceptionId = string;

export type ExceptionType =
  | "delay"
  | "damage"
  | "lost"
  | "customs_hold"
  | "address_issue"
  | "capacity_issue"
  | "weather"
  | "documentation"
  | "other";

export type ExceptionSeverity = "low" | "medium" | "high" | "critical";

export type ExceptionStatus =
  | "open"
  | "acknowledged"
  | "in_progress"
  | "resolved"
  | "dismissed";

export interface Exception {
  id: ExceptionId;
  shipmentId: ShipmentId;
  type: ExceptionType;
  status: ExceptionStatus;
  severity: ExceptionSeverity;
  title: string;
  description?: string;
  occurredAt: string;
  resolvedAt?: string;
  assignedToUserId?: string;
  createdAt: string;
  updatedAt: string;
}
