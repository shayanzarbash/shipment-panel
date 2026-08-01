"use client";

import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { ShipmentQueryKeys, ShipmentRepository } from "../api";
import { useNetworkStatus } from "@/src/shared/network";
import type { Exception, ShipmentStatus } from "@/src/entities";
import type {
  ApiListDto,
  LiveEvent,
  ShipmentDto,
} from "@/src/types";

const EVENT_INTERVAL_MS = 10;
const RENDER_THROTTLE_MS = 100;
const SHIPMENT_ID_SAMPLE_REFRESH_MS = 1_000;
const SHIPMENT_COUNT = 50_000;

const statuses: ShipmentStatus[] = [
  "booked",
  "pending_pickup",
  "in_transit",
  "at_hub",
  "out_for_delivery",
  "delivered",
  "delayed",
  "exception",
];

const ports = ["USNYC", "DEHAM", "CNSHA", "AEDXB", "IRBND", "GBFXT"];
const holdReasons = [
  "Carrier capacity hold",
  "Customs inspection",
  "Weather disruption",
  "Documentation review",
];

const seenEventIds = new Set<string>();
const lastSequenceByShipment = new Map<string, number>();
const nextSequenceByShipment = new Map<string, number>();
const recentEventsByShipment = new Map<string, LiveEvent>();
const MAX_SEEN_EVENT_IDS = 5_000;
const eventQueue: LiveEvent[] = [];
const isE2ERealtimeEnabled = process.env.NEXT_PUBLIC_E2E === "true";
const e2eRealtimeStorageKey = "shipment-ops.e2e-realtime";

type E2ERealtimeWindow = Window & {
  __shipmentOpsE2ERealtimeReady?: boolean;
};

let scheduledFrameId: number | undefined;
let scheduledTimeoutId: number | undefined;
let lastRenderFlushAt = 0;

export function ShipmentRealtimeEngine() {
  const queryClient = useQueryClient();
  const { isOnline } = useNetworkStatus();
  const cachedShipmentIdsRef = useRef<string[]>([]);

  useEffect(() => {
    if (!isOnline) {
      cancelScheduledFlush();
      eventQueue.splice(0, eventQueue.length);
      return;
    }

    if (isE2ERealtimeEnabled || isBrowserE2ERealtimeEnabled()) {
      const handleE2ELiveEvent = (event: Event) => {
        const liveEvent = (event as CustomEvent<LiveEvent>).detail;

        if (liveEvent) {
          enqueueRealtimeEvent(queryClient, liveEvent);
        }
      };
      const e2eWindow = window as E2ERealtimeWindow;

      window.addEventListener("shipment:e2e-live-event", handleE2ELiveEvent);
      e2eWindow.__shipmentOpsE2ERealtimeReady = true;

      return () => {
        window.removeEventListener(
          "shipment:e2e-live-event",
          handleE2ELiveEvent,
        );
        e2eWindow.__shipmentOpsE2ERealtimeReady = false;
        cancelScheduledFlush();
      };
    }

    cachedShipmentIdsRef.current = getCachedShipmentIds(queryClient);
    const sampleRefreshIntervalId = window.setInterval(() => {
      cachedShipmentIdsRef.current = getCachedShipmentIds(queryClient);
    }, SHIPMENT_ID_SAMPLE_REFRESH_MS);
    const intervalId = window.setInterval(() => {
      const event = createMockEvent(cachedShipmentIdsRef.current);

      enqueueRealtimeEvent(queryClient, event);
    }, EVENT_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      window.clearInterval(sampleRefreshIntervalId);
      cancelScheduledFlush();
    };
  }, [isOnline, queryClient]);

  return null;
}

function isBrowserE2ERealtimeEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    window.localStorage.getItem(e2eRealtimeStorageKey) === "true"
  );
}

function enqueueRealtimeEvent(queryClient: QueryClient, event: LiveEvent): void {
  eventQueue.push(event);
  scheduleRenderFlush(queryClient);
}

function scheduleRenderFlush(queryClient: QueryClient): void {
  if (scheduledFrameId !== undefined || scheduledTimeoutId !== undefined) {
    return;
  }

  const elapsed = performance.now() - lastRenderFlushAt;

  if (elapsed < RENDER_THROTTLE_MS) {
    scheduledTimeoutId = window.setTimeout(() => {
      scheduledTimeoutId = undefined;
      scheduleAnimationFrameFlush(queryClient);
    }, RENDER_THROTTLE_MS - elapsed);
    return;
  }

  scheduleAnimationFrameFlush(queryClient);
}

function scheduleAnimationFrameFlush(queryClient: QueryClient): void {
  scheduledFrameId = window.requestAnimationFrame(() => {
    scheduledFrameId = undefined;
    lastRenderFlushAt = performance.now();
    void flushQueuedEvents(queryClient);
  });
}

async function flushQueuedEvents(queryClient: QueryClient): Promise<void> {
  const events = eventQueue.splice(0, eventQueue.length);

  await processRealtimeEvents(queryClient, events);
}

function cancelScheduledFlush(): void {
  if (scheduledFrameId !== undefined) {
    window.cancelAnimationFrame(scheduledFrameId);
    scheduledFrameId = undefined;
  }

  if (scheduledTimeoutId !== undefined) {
    window.clearTimeout(scheduledTimeoutId);
    scheduledTimeoutId = undefined;
  }
}

export interface RealtimeEventProcessingSummary {
  appliedEventCount: number;
  ignoredEventCount: number;
  reconciledShipmentCount: number;
  decisions: EventDecision[];
}

export async function processRealtimeEvents(
  queryClient: QueryClient,
  events: LiveEvent[],
): Promise<RealtimeEventProcessingSummary> {
  // Classify sequentially to preserve ordering, then patch caches in grouped writes.
  const eventsToApply: LiveEvent[] = [];
  const decisions: EventDecision[] = [];
  const shipmentsToReconcile: Array<{ shipmentId: string; reason: string; event: LiveEvent }> = [];

  for (const event of events) {
    const decision = classifyEvent(queryClient, event);

    decisions.push(decision);

    if (decision.action === "ignore") {
      continue;
    }

    if (decision.action === "reconcile") {
      shipmentsToReconcile.push({
        event,
        reason: decision.reason,
        shipmentId: decision.shipmentId,
      });
      continue;
    }

    eventsToApply.push(event);
  }

  if (eventsToApply.length > 0) {
    applyEventsToShipmentLists(queryClient, eventsToApply);
    applyEventsToShipmentDetails(queryClient, eventsToApply);
    applyEventsToShipmentEvents(queryClient, eventsToApply);
  }

  for (const { event, reason, shipmentId } of shipmentsToReconcile) {
    markShipmentStale(queryClient, shipmentId, reason);
    await reconcileShipment(queryClient, shipmentId, event.sequence);
    if (event.sequence !== undefined) {
      lastSequenceByShipment.set(shipmentId, event.sequence);
    }
  }

  return {
    appliedEventCount: eventsToApply.length,
    ignoredEventCount: decisions.filter((decision) => decision.action === "ignore")
      .length,
    reconciledShipmentCount: shipmentsToReconcile.length,
    decisions,
  };
}

export type EventDecision =
  | { action: "apply"; shipmentId: string }
  | { action: "ignore"; reason: string }
  | { action: "reconcile"; shipmentId: string; reason: string };

export function resetRealtimeEngineStateForTests(): void {
  seenEventIds.clear();
  lastSequenceByShipment.clear();
  nextSequenceByShipment.clear();
  recentEventsByShipment.clear();
  eventQueue.splice(0, eventQueue.length);
  lastRenderFlushAt = 0;
}

function classifyEvent(
  queryClient: QueryClient,
  event: LiveEvent,
): EventDecision {
  const shipmentId = getShipmentId(event);

  if (!shipmentId) {
    return { action: "ignore", reason: "missing_shipment_id" };
  }

  if (seenEventIds.has(event.id)) {
    return { action: "ignore", reason: "duplicate_event" };
  }

  rememberEventId(event.id);

  const sequence = event.sequence;
  const lastSequence = lastSequenceByShipment.get(shipmentId) ?? 0;

  if (sequence !== undefined && sequence <= lastSequence) {
    return { action: "ignore", reason: "older_sequence" };
  }

  if (isOlderThanCachedShipment(queryClient, event, shipmentId)) {
    return { action: "ignore", reason: "stale_event_timestamp" };
  }

  if (sequence !== undefined && sequence > lastSequence + 1) {
    return {
      action: "reconcile",
      shipmentId,
      reason: `sequence_gap:${lastSequence}->${sequence}`,
    };
  }

  if (sequence !== undefined) {
    lastSequenceByShipment.set(shipmentId, sequence);
  }

  return { action: "apply", shipmentId };
}

function applyEventsToShipmentLists(
  queryClient: QueryClient,
  events: LiveEvent[],
): void {
  const eventsByShipmentId = groupEventsByShipmentId(events);

  queryClient.setQueriesData<ApiListDto<ShipmentDto>>(
    { queryKey: ShipmentQueryKeys.lists() },
    (current) => patchShipmentListBatch(current, eventsByShipmentId),
  );
}

function applyEventsToShipmentDetails(
  queryClient: QueryClient,
  events: LiveEvent[],
): void {
  const eventsByShipmentId = groupEventsByShipmentId(events);

  eventsByShipmentId.forEach((shipmentEvents, shipmentId) => {
    queryClient.setQueryData<ShipmentDto>(
      ShipmentQueryKeys.detail(shipmentId),
      (current) => patchShipmentBatch(current, shipmentEvents),
    );
  });
}

function applyEventsToShipmentEvents(
  queryClient: QueryClient,
  events: LiveEvent[],
): void {
  const eventsByShipmentId = groupEventsByShipmentId(events);

  eventsByShipmentId.forEach((shipmentEvents, shipmentId) => {
    queryClient.setQueriesData<ApiListDto<LiveEvent>>(
      {
        predicate: (query) =>
          Array.isArray(query.queryKey) &&
          query.queryKey[0] === "shipments" &&
          query.queryKey[1] === "detail" &&
          query.queryKey[2] === shipmentId &&
          query.queryKey.includes("events"),
      },
      (current) =>
        current
          ? {
              ...current,
              items: [...shipmentEvents].reverse().concat(current.items).slice(
                0,
                current.pageInfo.pageSize,
              ),
            }
          : current,
    );
  });
}

function patchShipmentListBatch(
  current: ApiListDto<ShipmentDto> | undefined,
  eventsByShipmentId: Map<string, LiveEvent[]>,
): ApiListDto<ShipmentDto> | undefined {
  if (!current) return current;

  let didChange = false;
  const items = current.items.map((shipment) => {
    const shipmentEvents = eventsByShipmentId.get(shipment.id);

    if (!shipmentEvents) {
      return shipment;
    }

    const nextShipment = patchShipmentBatch(shipment, shipmentEvents) ?? shipment;
    didChange = didChange || nextShipment !== shipment;

    return nextShipment;
  });

  return didChange ? { ...current, items } : current;
}

function patchShipmentBatch(
  shipment: ShipmentDto | undefined,
  events: LiveEvent[],
): ShipmentDto | undefined {
  return events.reduce(
    (current, event) => patchShipment(current, event),
    shipment,
  );
}

function patchShipment(
  shipment: ShipmentDto | undefined,
  event: LiveEvent,
): ShipmentDto | undefined {
  if (!shipment) return shipment;

  const shipmentId = getShipmentId(event);

  if (shipment.id !== shipmentId) return shipment;

  const updatedAt = event.occurredAt;

  switch (event.type) {
    case "shipment.status_changed":
      return {
        ...shipment,
        status: event.payload.nextStatus,
        updated_at: updatedAt,
        is_stale: false,
        stale_reason: undefined,
        last_event_sequence: event.sequence ?? shipment.last_event_sequence,
      };
    case "shipment.eta_updated":
      return {
        ...shipment,
        estimated_delivery_at: event.payload.nextEta,
        updated_at: updatedAt,
        is_stale: false,
        stale_reason: undefined,
        last_event_sequence: event.sequence ?? shipment.last_event_sequence,
      };
    case "shipment.port_changed":
      return {
        ...shipment,
        destination: {
          ...shipment.destination,
          name: `${event.payload.nextPort} Port`,
          city: event.payload.nextPort,
        },
        updated_at: updatedAt,
        is_stale: false,
        stale_reason: undefined,
        last_event_sequence: event.sequence ?? shipment.last_event_sequence,
      };
    case "shipment.hold_added":
      return {
        ...shipment,
        status: "delayed",
        updated_at: updatedAt,
        is_stale: false,
        stale_reason: undefined,
        last_event_sequence: event.sequence ?? shipment.last_event_sequence,
      };
    case "exception.created":
      return {
        ...shipment,
        status: "exception",
        exception_ids: shipment.exception_ids.includes(event.payload.exception.id)
          ? shipment.exception_ids
          : [...shipment.exception_ids, event.payload.exception.id],
        updated_at: updatedAt,
        is_stale: false,
        stale_reason: undefined,
        last_event_sequence: event.sequence ?? shipment.last_event_sequence,
      };
    case "exception.resolved":
      return {
        ...shipment,
        exception_ids: shipment.exception_ids.filter(
          (id) => id !== event.payload.exceptionId,
        ),
        updated_at: updatedAt,
        is_stale: false,
        stale_reason: undefined,
        last_event_sequence: event.sequence ?? shipment.last_event_sequence,
      };
    default:
      return shipment;
  }
}

function createMockEvent(cachedShipmentIds: string[]): LiveEvent {
  const shipmentId =
    cachedShipmentIds.length > 0 ? randomItem(cachedShipmentIds) : randomShipmentId();
  const occurredAt = new Date().toISOString();
  const eventType = randomInt(6);
  const sequence = nextSequence(shipmentId);

  switch (eventType) {
    case 0:
      return rememberRecentEvent({
        id: createEventId("status", shipmentId),
        type: "shipment.status_changed",
        source: "carrier",
        occurredAt,
        receivedAt: occurredAt,
        sequence,
        payload: {
          shipmentId,
          previousStatus: randomItem(statuses),
          nextStatus: randomItem(statuses),
        },
      });
    case 1:
      return rememberRecentEvent({
        id: createEventId("exception-created", shipmentId),
        type: "exception.created",
        source: "system",
        occurredAt,
        receivedAt: occurredAt,
        sequence,
        payload: {
          exception: createException(shipmentId, occurredAt),
        },
      });
    case 2:
      return rememberRecentEvent({
        id: createEventId("exception-resolved", shipmentId),
        type: "exception.resolved",
        source: "user",
        occurredAt,
        receivedAt: occurredAt,
        sequence,
        payload: {
          shipmentId,
          exceptionId: exceptionIdForShipment(shipmentId),
          resolvedAt: occurredAt,
        },
      });
    case 3:
      return rememberRecentEvent({
        id: createEventId("eta", shipmentId),
        type: "shipment.eta_updated",
        source: "carrier",
        occurredAt,
        receivedAt: occurredAt,
        sequence,
        payload: {
          shipmentId,
          previousEta: undefined,
          nextEta: createEta(),
        },
      });
    case 4:
      return rememberRecentEvent({
        id: createEventId("port", shipmentId),
        type: "shipment.port_changed",
        source: "carrier",
        occurredAt,
        receivedAt: occurredAt,
        sequence,
        payload: {
          shipmentId,
          previousPort: randomItem(ports),
          nextPort: randomItem(ports),
        },
      });
    default:
      return rememberRecentEvent({
        id: createEventId("hold", shipmentId),
        type: "shipment.hold_added",
        source: "system",
        occurredAt,
        receivedAt: occurredAt,
        sequence,
        payload: {
          shipmentId,
          reason: randomItem(holdReasons),
        },
      });
  }
}

function createException(shipmentId: string, occurredAt: string): Exception {
  return {
    id: exceptionIdForShipment(shipmentId),
    shipmentId,
    type: "delay",
    status: "open",
    severity: "high",
    title: "Realtime exception",
    description: "Generated by the mock realtime event engine.",
    occurredAt,
    createdAt: occurredAt,
    updatedAt: occurredAt,
  };
}

function getShipmentId(event: LiveEvent): string | undefined {
  switch (event.type) {
    case "shipment.created":
    case "shipment.updated":
      return event.payload.shipment.id;
    case "exception.created":
    case "exception.updated":
      return event.payload.exception.shipmentId;
    case "shipment.status_changed":
    case "shipment.milestone_added":
    case "shipment.deleted":
    case "shipment.eta_updated":
    case "shipment.port_changed":
    case "shipment.hold_added":
    case "exception.resolved":
      return event.payload.shipmentId;
  }
}

function groupEventsByShipmentId(events: LiveEvent[]): Map<string, LiveEvent[]> {
  const eventsByShipmentId = new Map<string, LiveEvent[]>();

  events.forEach((event) => {
    const shipmentId = getShipmentId(event);

    if (!shipmentId) return;

    const shipmentEvents = eventsByShipmentId.get(shipmentId);

    if (shipmentEvents) {
      shipmentEvents.push(event);
      return;
    }

    eventsByShipmentId.set(shipmentId, [event]);
  });

  return eventsByShipmentId;
}

function getCachedShipmentIds(queryClient: QueryClient): string[] {
  const listEntries = queryClient.getQueriesData<ApiListDto<ShipmentDto>>({
    queryKey: ShipmentQueryKeys.lists(),
  });
  const listIds = listEntries.flatMap(([, data]) =>
    data?.items.map((shipment) => shipment.id) ?? [],
  );

  return [...new Set(listIds)];
}

function markShipmentStale(
  queryClient: QueryClient,
  shipmentId: string,
  reason: string,
): void {
  const markStale = (shipment: ShipmentDto | undefined) =>
    shipment?.id === shipmentId
      ? { ...shipment, is_stale: true, stale_reason: reason }
      : shipment;

  queryClient.setQueriesData<ApiListDto<ShipmentDto>>(
    { queryKey: ShipmentQueryKeys.lists() },
    (current) => {
      if (!current) return current;

      let didChange = false;
      const items = current.items.map((shipment) => {
        const nextShipment = markStale(shipment) ?? shipment;
        didChange = didChange || nextShipment !== shipment;

        return nextShipment;
      });

      return didChange ? { ...current, items } : current;
    },
  );
  queryClient.setQueryData<ShipmentDto>(
    ShipmentQueryKeys.detail(shipmentId),
    markStale,
  );
}

async function reconcileShipment(
  queryClient: QueryClient,
  shipmentId: string,
  expectedSequence?: number,
): Promise<void> {
  try {
    const shipment = await ShipmentRepository.getShipmentById(shipmentId);
    const reconciledShipment: ShipmentDto = {
      ...shipment,
      is_stale: false,
      stale_reason: undefined,
      reconciled_at: new Date().toISOString(),
      last_event_sequence:
        expectedSequence ?? lastSequenceByShipment.get(shipmentId),
    };

    queryClient.setQueryData(
      ShipmentQueryKeys.detail(shipmentId),
      reconciledShipment,
    );
    queryClient.setQueriesData<ApiListDto<ShipmentDto>>(
      { queryKey: ShipmentQueryKeys.lists() },
      (current) => {
        if (!current) return current;

        let didChange = false;
        const items = current.items.map((shipment) => {
          if (shipment.id !== shipmentId) {
            return shipment;
          }

          didChange = true;
          return reconciledShipment;
        });

        return didChange ? { ...current, items } : current;
      },
    );
  } catch {
    markShipmentStale(queryClient, shipmentId, "reconciliation_failed");
  }
}

function isOlderThanCachedShipment(
  queryClient: QueryClient,
  event: LiveEvent,
  shipmentId: string,
): boolean {
  const shipment = findCachedShipment(queryClient, shipmentId);

  return shipment ? event.occurredAt < shipment.updated_at : false;
}

function findCachedShipment(
  queryClient: QueryClient,
  shipmentId: string,
): ShipmentDto | undefined {
  const detail = queryClient.getQueryData<ShipmentDto>(
    ShipmentQueryKeys.detail(shipmentId),
  );

  if (detail) return detail;

  const listEntries = queryClient.getQueriesData<ApiListDto<ShipmentDto>>({
    queryKey: ShipmentQueryKeys.lists(),
  });

  return listEntries
    .flatMap(([, data]) => data?.items ?? [])
    .find((shipment) => shipment.id === shipmentId);
}

function rememberEventId(eventId: string): void {
  seenEventIds.add(eventId);

  if (seenEventIds.size <= MAX_SEEN_EVENT_IDS) return;

  const oldestEventId = seenEventIds.values().next().value as string | undefined;

  if (oldestEventId) {
    seenEventIds.delete(oldestEventId);
  }
}

function rememberRecentEvent<TEvent extends LiveEvent>(event: TEvent): TEvent {
  const shipmentId = getShipmentId(event);

  if (shipmentId) {
    recentEventsByShipment.set(shipmentId, event);
  }

  return event;
}

function nextSequence(shipmentId: string): number {
  if (Math.random() < 0.04) {
    const duplicate = recentEventsByShipment.get(shipmentId);

    if (duplicate?.sequence !== undefined) {
      return duplicate.sequence;
    }
  }

  const current = nextSequenceByShipment.get(shipmentId) ?? 0;
  const increment = Math.random() < 0.06 ? 2 : 1;
  const next = current + increment;

  nextSequenceByShipment.set(shipmentId, next);

  return next;
}

function randomShipmentId(): string {
  return `shp-${String(randomInt(SHIPMENT_COUNT) + 1).padStart(6, "0")}`;
}

function exceptionIdForShipment(shipmentId: string): string {
  return `exc-${shipmentId.replace("shp-", "")}`;
}

function createEventId(type: string, shipmentId: string): string {
  return `rt-${type}-${shipmentId}-${Date.now()}-${randomInt(100_000)}`;
}

function createEta(): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + randomInt(21) + 1);

  return date.toISOString();
}

function randomItem<TItem>(items: readonly TItem[]): TItem {
  return items[randomInt(items.length)]!;
}

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}
