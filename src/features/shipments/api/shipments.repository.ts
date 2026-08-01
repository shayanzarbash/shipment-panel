import { ShipmentApi } from "./shipments.api";
import { toShipmentApplicationError } from "./shipment-error-mapper";
import type {
  ApiListDto,
  LiveEvent,
  ResolveExceptionRequestDto,
  ResolveExceptionResponseDto,
  ShipmentDto,
  ShipmentEventsRequestDto,
  ShipmentListRequestDto,
} from "@/src/types";

export interface ShipmentRepositoryContract {
  getShipments(
    filters: ShipmentListRequestDto,
    signal?: AbortSignal,
  ): Promise<ApiListDto<ShipmentDto>>;

  getShipmentById(
    shipmentId: string,
    signal?: AbortSignal,
  ): Promise<ShipmentDto>;

  getShipmentEvents(
    shipmentId: string,
    filters: ShipmentEventsRequestDto,
    signal?: AbortSignal,
  ): Promise<ApiListDto<LiveEvent>>;

  resolveException(
    request: ResolveExceptionRequestDto,
    idempotencyKey: string,
  ): Promise<ResolveExceptionResponseDto>;
}

export const ShipmentRepository: ShipmentRepositoryContract = {
  getShipments(
    filters: ShipmentListRequestDto,
    signal?: AbortSignal,
  ): Promise<ApiListDto<ShipmentDto>> {
    return withShipmentApplicationError(() =>
      ShipmentApi.getShipments(filters, signal),
    );
  },

  getShipmentById(
    shipmentId: string,
    signal?: AbortSignal,
  ): Promise<ShipmentDto> {
    return withShipmentApplicationError(() =>
      ShipmentApi.getShipment(shipmentId, signal),
    );
  },

  getShipmentEvents(
    shipmentId: string,
    filters: ShipmentEventsRequestDto,
    signal?: AbortSignal,
  ): Promise<ApiListDto<LiveEvent>> {
    return withShipmentApplicationError(() =>
      ShipmentApi.getShipmentEvents(shipmentId, filters, signal),
    );
  },

  resolveException(
    request: ResolveExceptionRequestDto,
    idempotencyKey: string,
  ): Promise<ResolveExceptionResponseDto> {
    return withShipmentApplicationError(() =>
      ShipmentApi.resolveException(request, idempotencyKey),
    );
  },
};

async function withShipmentApplicationError<TData>(
  operation: () => Promise<TData>,
): Promise<TData> {
  try {
    return await operation();
  } catch (error) {
    throw toShipmentApplicationError(error);
  }
}
