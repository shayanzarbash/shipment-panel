import { apiClient, toQueryString } from "@/src/shared/api";
import { encodeSafeShipmentPathSegment } from "@/src/shared/security";
import type {
  ApiListDto,
  LiveEvent,
  ResolveExceptionRequestDto,
  ResolveExceptionResponseDto,
  ShipmentDto,
  ShipmentEventsRequestDto,
  ShipmentListRequestDto,
} from "@/src/types";

const SHIPMENTS_ENDPOINT = "/shipments";
const EXCEPTIONS_RESOLVE_ENDPOINT = "/exceptions/resolve";

export interface ShipmentApiContract {
  getShipments(
    request: ShipmentListRequestDto,
    signal?: AbortSignal,
  ): Promise<ApiListDto<ShipmentDto>>;

  getShipment(shipmentId: string, signal?: AbortSignal): Promise<ShipmentDto>;

  getShipmentEvents(
    shipmentId: string,
    request: ShipmentEventsRequestDto,
    signal?: AbortSignal,
  ): Promise<ApiListDto<LiveEvent>>;

  resolveException(
    request: ResolveExceptionRequestDto,
    idempotencyKey: string,
  ): Promise<ResolveExceptionResponseDto>;
}

export const ShipmentApi: ShipmentApiContract = {
  getShipments(
    request: ShipmentListRequestDto,
    signal?: AbortSignal,
  ): Promise<ApiListDto<ShipmentDto>> {
    return apiClient.get<ApiListDto<ShipmentDto>>(
      `${SHIPMENTS_ENDPOINT}${toQueryString(request)}`,
      { signal },
    );
  },

  getShipment(shipmentId: string, signal?: AbortSignal): Promise<ShipmentDto> {
    const safeShipmentId = encodeSafeShipmentPathSegment(shipmentId);

    return apiClient.get<ShipmentDto>(`${SHIPMENTS_ENDPOINT}/${safeShipmentId}`, {
      signal,
    });
  },

  getShipmentEvents(
    shipmentId: string,
    request: ShipmentEventsRequestDto,
    signal?: AbortSignal,
  ): Promise<ApiListDto<LiveEvent>> {
    const safeShipmentId = encodeSafeShipmentPathSegment(shipmentId);

    return apiClient.get<ApiListDto<LiveEvent>>(
      `${SHIPMENTS_ENDPOINT}/${safeShipmentId}/events${toQueryString(request)}`,
      { signal },
    );
  },

  resolveException(
    request: ResolveExceptionRequestDto,
    idempotencyKey: string,
  ): Promise<ResolveExceptionResponseDto> {
    return apiClient.post<
      ResolveExceptionResponseDto,
      ResolveExceptionRequestDto
    >(
      EXCEPTIONS_RESOLVE_ENDPOINT,
      {
        body: request,
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
      },
    );
  },
};
