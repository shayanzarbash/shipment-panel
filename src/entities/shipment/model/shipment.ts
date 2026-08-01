export type ShipmentId = string;

export type ShipmentStatus =
  | "draft"
  | "booked"
  | "pending_pickup"
  | "in_transit"
  | "at_hub"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "returned"
  | "delayed"
  | "exception";

export type ShipmentPriority = "low" | "normal" | "high" | "urgent";

export type ShipmentTransportMode =
  | "air"
  | "ocean"
  | "rail"
  | "road"
  | "multimodal";

export interface ShipmentParty {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

export interface ShipmentLocation {
  name: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  countryCode: string;
  latitude?: number;
  longitude?: number;
}

export interface ShipmentStop {
  id: string;
  sequence: number;
  type: "pickup" | "handoff" | "delivery";
  location: ShipmentLocation;
  plannedAt?: string;
  estimatedAt?: string;
  actualAt?: string;
}

export interface ShipmentMilestone {
  id: string;
  label: string;
  occurredAt: string;
  location?: ShipmentLocation;
  source: "carrier" | "system" | "user" | "integration";
}

export interface Shipment {
  id: ShipmentId;
  referenceNumber: string;
  status: ShipmentStatus;
  priority: ShipmentPriority;
  transportMode: ShipmentTransportMode;
  origin: ShipmentLocation;
  destination: ShipmentLocation;
  shipper?: ShipmentParty;
  consignee?: ShipmentParty;
  carrier?: ShipmentParty;
  stops: ShipmentStop[];
  milestones: ShipmentMilestone[];
  exceptionIds: string[];
  createdAt: string;
  updatedAt: string;
  estimatedDeliveryAt?: string;
  deliveredAt?: string;
}
