import type { QueryClient } from "@tanstack/react-query";
import { ShipmentQueryKeys } from "../api/shipment-query-keys";
import type {
  ApiListDto,
  LiveEvent,
  ResolveExceptionRequestDto,
  ShipmentDto,
} from "@/src/types";

export interface ResolveExceptionMutationInput
  extends ResolveExceptionRequestDto {
  idempotencyKey: string;
}

export interface ResolveExceptionRollbackContext {
  shipmentId: string;
  detail: ShipmentDto | undefined;
  lists: Array<readonly [readonly unknown[], ApiListDto<ShipmentDto> | undefined]>;
  events: Array<readonly [readonly unknown[], ApiListDto<LiveEvent> | undefined]>;
}

export function snapshotResolveExceptionCaches(
  queryClient: QueryClient,
  shipmentId: string,
): ResolveExceptionRollbackContext {
  const detail = queryClient.getQueryData<ShipmentDto>(
    ShipmentQueryKeys.detail(shipmentId),
  );
  const lists = queryClient.getQueriesData<ApiListDto<ShipmentDto>>({
    queryKey: ShipmentQueryKeys.lists(),
  });
  const events = queryClient.getQueriesData<ApiListDto<LiveEvent>>({
    predicate: (query) =>
      Array.isArray(query.queryKey) &&
      query.queryKey[0] === "shipments" &&
      query.queryKey[1] === "detail" &&
      query.queryKey[2] === shipmentId &&
      query.queryKey.includes("events"),
  });

  return { shipmentId, detail, lists, events };
}

export function rollbackResolveExceptionCaches(
  queryClient: QueryClient,
  context: ResolveExceptionRollbackContext,
): void {
  queryClient.setQueryData(
    ShipmentQueryKeys.detail(context.shipmentId),
    context.detail,
  );
  context.lists.forEach(([queryKey, data]) => {
    queryClient.setQueryData(queryKey, data);
  });
  context.events.forEach(([queryKey, data]) => {
    queryClient.setQueryData(queryKey, data);
  });
}

export function patchResolvedExceptionCaches(
  queryClient: QueryClient,
  request: ResolveExceptionMutationInput,
  resolvedAt: string,
): void {
  const patchShipment = (shipment: ShipmentDto | undefined) =>
    shipment?.id === request.shipmentId
      ? {
          ...shipment,
          exception_ids: shipment.exception_ids.filter(
            (id) => id !== request.exceptionId,
          ),
          updated_at: resolvedAt,
        }
      : shipment;

  queryClient.setQueryData<ShipmentDto>(
    ShipmentQueryKeys.detail(request.shipmentId),
    patchShipment,
  );
  queryClient.setQueriesData<ApiListDto<ShipmentDto>>(
    { queryKey: ShipmentQueryKeys.lists() },
    (current) => {
      if (!current) return current;

      let didChange = false;
      const items = current.items.map((shipment) => {
        const nextShipment = patchShipment(shipment) ?? shipment;
        didChange = didChange || nextShipment !== shipment;

        return nextShipment;
      });

      return didChange ? { ...current, items } : current;
    },
  );
  queryClient.setQueriesData<ApiListDto<LiveEvent>>(
    {
      predicate: (query) =>
        Array.isArray(query.queryKey) &&
        query.queryKey[0] === "shipments" &&
        query.queryKey[1] === "detail" &&
        query.queryKey[2] === request.shipmentId &&
        query.queryKey.includes("events"),
    },
    (current) => {
      if (!current) return current;

      const optimisticEvent: LiveEvent = {
        id: `optimistic-${request.idempotencyKey}`,
        type: "exception.resolved",
        source: "user",
        occurredAt: resolvedAt,
        receivedAt: resolvedAt,
        payload: {
          exceptionId: request.exceptionId,
          shipmentId: request.shipmentId,
          resolvedAt,
        },
      };

      return {
        ...current,
        items: [
          optimisticEvent,
          ...current.items.filter((event) => event.id !== optimisticEvent.id),
        ].slice(0, current.pageInfo.pageSize),
      };
    },
  );
}
