import type {
  ShipmentEventsRequestDto,
  ShipmentListRequestDto,
} from "@/src/types";

export const ShipmentQueryKeys = {
  all: ["shipments"] as const,
  lists: () => [...ShipmentQueryKeys.all, "list"] as const,
  list: (filters: ShipmentListRequestDto) =>
    [...ShipmentQueryKeys.lists(), filters] as const,
  details: () => [...ShipmentQueryKeys.all, "detail"] as const,
  detail: (shipmentId: string) =>
    [...ShipmentQueryKeys.details(), shipmentId] as const,
  events: (shipmentId: string, filters: ShipmentEventsRequestDto) =>
    [...ShipmentQueryKeys.detail(shipmentId), "events", filters] as const,
};
