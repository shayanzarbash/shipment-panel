"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ShipmentQueryKeys } from "../api/shipment-query-keys";
import { ShipmentRepository } from "../api/shipments.repository";
import {
  patchResolvedExceptionCaches,
  rollbackResolveExceptionCaches,
  snapshotResolveExceptionCaches,
  type ResolveExceptionMutationInput,
  type ResolveExceptionRollbackContext,
} from "../model/resolve-exception-cache";
import { ApplicationError } from "@/src/shared/errors";
import type {
  ResolveExceptionResponseDto,
  ShipmentEventsRequestDto,
  ShipmentListRequestDto,
} from "@/src/types";

export function useShipments(filters: ShipmentListRequestDto) {
  return useQuery({
    queryKey: ShipmentQueryKeys.list(filters),
    queryFn: ({ signal }) => {
      return ShipmentRepository.getShipments(filters, signal);
    },
    notifyOnChangeProps: [
      "data",
      "dataUpdatedAt",
      "error",
      "isError",
      "isFetching",
      "isLoading",
      "isStale",
      "refetch",
    ],
    placeholderData: keepPreviousData,
  });
}

export function useShipment(shipmentId: string) {
  return useQuery({
    queryKey: ShipmentQueryKeys.detail(shipmentId),
    queryFn: ({ signal }) =>
      ShipmentRepository.getShipmentById(shipmentId, signal),
    enabled: shipmentId.length > 0,
    notifyOnChangeProps: [
      "data",
      "dataUpdatedAt",
      "error",
      "isError",
      "isFetching",
      "isLoading",
      "refetch",
    ],
  });
}

export function useShipmentEvents(
  shipmentId: string,
  filters: ShipmentEventsRequestDto,
) {
  return useQuery({
    queryKey: ShipmentQueryKeys.events(shipmentId, filters),
    queryFn: ({ signal }) =>
      ShipmentRepository.getShipmentEvents(shipmentId, filters, signal),
    enabled: shipmentId.length > 0,
    notifyOnChangeProps: ["data", "error", "isError", "isFetching", "isLoading"],
  });
}

export function useResolveException() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: ResolveExceptionMutationInput) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new ApplicationError({
          code: "networkOffline",
          kind: "network",
          message: "Network is offline.",
        });
      }

      return ShipmentRepository.resolveException(request, request.idempotencyKey);
    },
    onMutate: async (
      request,
    ): Promise<ResolveExceptionRollbackContext> => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return {
          shipmentId: request.shipmentId,
          detail: undefined,
          lists: [],
          events: [],
        };
      }

      await queryClient.cancelQueries({
        queryKey: ShipmentQueryKeys.detail(request.shipmentId),
      });
      await queryClient.cancelQueries({ queryKey: ShipmentQueryKeys.lists() });

      const context = snapshotResolveExceptionCaches(
        queryClient,
        request.shipmentId,
      );
      const resolvedAt = new Date().toISOString();

      patchResolvedExceptionCaches(queryClient, request, resolvedAt);

      return context;
    },
    onError: (_error, _request, context) => {
      if (!context) return;

      rollbackResolveExceptionCaches(queryClient, context);
    },
    onSuccess: (
      response: ResolveExceptionResponseDto,
      request: ResolveExceptionMutationInput,
    ) => {
      patchResolvedExceptionCaches(
        queryClient,
        request,
        response.exception.resolved_at ?? new Date().toISOString(),
      );
    },
  });
}

export const ShipmentHooks = {
  useShipment,
  useShipmentEvents,
  useShipments,
  useResolveException,
};
