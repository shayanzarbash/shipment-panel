import type {
  Exception,
  ExceptionId,
  Shipment,
  ShipmentId,
  ShipmentMilestone,
  ShipmentStatus,
} from "@/src/entities/shipment";

export type LiveEventId = string;

export type LiveEventSource =
  | "carrier"
  | "system"
  | "user"
  | "integration";

export interface LiveEventBase<TType extends string, TPayload> {
  id: LiveEventId;
  type: TType;
  payload: TPayload;
  source: LiveEventSource;
  occurredAt: string;
  receivedAt: string;
  sequence?: number;
}

export type LiveEvent =
  | ShipmentCreatedEvent
  | ShipmentUpdatedEvent
  | ShipmentStatusChangedEvent
  | ShipmentMilestoneAddedEvent
  | ShipmentDeletedEvent
  | ShipmentEtaUpdatedEvent
  | ShipmentPortChangedEvent
  | ShipmentHoldAddedEvent
  | ExceptionCreatedEvent
  | ExceptionUpdatedEvent
  | ExceptionResolvedEvent;

export type ShipmentCreatedEvent = LiveEventBase<
  "shipment.created",
  { shipment: Shipment }
>;

export type ShipmentUpdatedEvent = LiveEventBase<
  "shipment.updated",
  { shipment: Shipment; changedFields: string[] }
>;

export type ShipmentStatusChangedEvent = LiveEventBase<
  "shipment.status_changed",
  {
    shipmentId: ShipmentId;
    previousStatus: ShipmentStatus;
    nextStatus: ShipmentStatus;
  }
>;

export type ShipmentMilestoneAddedEvent = LiveEventBase<
  "shipment.milestone_added",
  {
    shipmentId: ShipmentId;
    milestone: ShipmentMilestone;
  }
>;

export type ShipmentDeletedEvent = LiveEventBase<
  "shipment.deleted",
  { shipmentId: ShipmentId }
>;

export type ShipmentEtaUpdatedEvent = LiveEventBase<
  "shipment.eta_updated",
  {
    shipmentId: ShipmentId;
    previousEta?: string;
    nextEta: string;
  }
>;

export type ShipmentPortChangedEvent = LiveEventBase<
  "shipment.port_changed",
  {
    shipmentId: ShipmentId;
    previousPort: string;
    nextPort: string;
  }
>;

export type ShipmentHoldAddedEvent = LiveEventBase<
  "shipment.hold_added",
  {
    shipmentId: ShipmentId;
    reason: string;
  }
>;

export type ExceptionCreatedEvent = LiveEventBase<
  "exception.created",
  { exception: Exception }
>;

export type ExceptionUpdatedEvent = LiveEventBase<
  "exception.updated",
  { exception: Exception; changedFields: string[] }
>;

export type ExceptionResolvedEvent = LiveEventBase<
  "exception.resolved",
  {
    exceptionId: ExceptionId;
    shipmentId: ShipmentId;
    resolvedAt: string;
  }
>;
