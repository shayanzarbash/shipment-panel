const assert = require("node:assert/strict");
const test = require("node:test");
const { QueryClient } = require("@tanstack/react-query");

const { ShipmentQueryKeys } = require("../api/shipment-query-keys.ts");
const { ShipmentRepository } = require("../api/shipments.repository.ts");
const {
  processRealtimeEvents,
  resetRealtimeEngineStateForTests,
} = require("./shipment-realtime-engine.tsx");

test.afterEach(() => {
  resetRealtimeEngineStateForTests();
});

test("duplicate events are ignored and do not rewrite cached state", async () => {
  const queryClient = createQueryClientWithShipment();
  const event = statusEvent({
    id: "evt-1",
    nextStatus: "delayed",
    sequence: 1,
  });

  const firstSummary = await processRealtimeEvents(queryClient, [event]);
  const afterFirst = queryClient.getQueryData(ShipmentQueryKeys.detail("shp-000001"));
  const duplicateSummary = await processRealtimeEvents(queryClient, [event]);
  const afterDuplicate = queryClient.getQueryData(
    ShipmentQueryKeys.detail("shp-000001"),
  );

  assert.equal(firstSummary.appliedEventCount, 1);
  assert.equal(duplicateSummary.ignoredEventCount, 1);
  assert.equal(duplicateSummary.decisions[0].reason, "duplicate_event");
  assert.equal(afterDuplicate, afterFirst);
  assert.equal(afterDuplicate.status, "delayed");
});

test("out-of-order events with older sequences are rejected", async () => {
  const queryClient = createQueryClientWithShipment();

  await processRealtimeEvents(queryClient, [
    statusEvent({ id: "evt-1", nextStatus: "in_transit", sequence: 1 }),
    statusEvent({ id: "evt-2", nextStatus: "delayed", sequence: 2 }),
  ]);
  const summary = await processRealtimeEvents(queryClient, [
    statusEvent({ id: "evt-older", nextStatus: "delivered", sequence: 1 }),
  ]);
  const shipment = queryClient.getQueryData(ShipmentQueryKeys.detail("shp-000001"));

  assert.equal(summary.ignoredEventCount, 1);
  assert.equal(summary.decisions[0].reason, "older_sequence");
  assert.equal(shipment.status, "delayed");
  assert.equal(shipment.last_event_sequence, 2);
});

test("sequence gaps trigger reconciliation instead of applying the stale delta", async () => {
  const queryClient = createQueryClientWithShipment();
  const originalGetShipmentById = ShipmentRepository.getShipmentById;

  ShipmentRepository.getShipmentById = async () => ({
    ...createShipment({
      status: "exception",
      updated_at: "2026-01-01T00:03:00.000Z",
    }),
    exception_ids: ["exc-1"],
  });

  try {
    const summary = await processRealtimeEvents(queryClient, [
      statusEvent({ id: "evt-gap", nextStatus: "delivered", sequence: 3 }),
    ]);
    const shipment = queryClient.getQueryData(
      ShipmentQueryKeys.detail("shp-000001"),
    );

    assert.equal(summary.reconciledShipmentCount, 1);
    assert.equal(summary.decisions[0].action, "reconcile");
    assert.equal(summary.decisions[0].reason, "sequence_gap:0->3");
    assert.equal(shipment.status, "exception");
    assert.equal(shipment.is_stale, false);
    assert.equal(shipment.last_event_sequence, 3);
    assert.ok(shipment.reconciled_at);
  } finally {
    ShipmentRepository.getShipmentById = originalGetShipmentById;
  }
});

test("shipment state reducer applies ordered status and exception updates once", async () => {
  const queryClient = createQueryClientWithShipment({
    exception_ids: ["exc-1"],
    status: "exception",
  });

  const summary = await processRealtimeEvents(queryClient, [
    exceptionResolvedEvent({ id: "evt-resolved", sequence: 1 }),
    statusEvent({ id: "evt-status", nextStatus: "in_transit", sequence: 2 }),
  ]);
  const shipment = queryClient.getQueryData(ShipmentQueryKeys.detail("shp-000001"));
  const list = queryClient.getQueryData(
    ShipmentQueryKeys.list({ page: 1, pageSize: 25 }),
  );

  assert.equal(summary.appliedEventCount, 2);
  assert.deepEqual(shipment.exception_ids, []);
  assert.equal(shipment.status, "in_transit");
  assert.equal(shipment.last_event_sequence, 2);
  assert.equal(list.items[0].status, "in_transit");
  assert.deepEqual(list.items[0].exception_ids, []);
});

function createQueryClientWithShipment(overrides = {}) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const shipment = createShipment(overrides);
  const list = {
    items: [shipment],
    pageInfo: {
      page: 1,
      pageSize: 25,
      totalItems: 1,
      totalPages: 1,
    },
  };
  const events = {
    items: [],
    pageInfo: {
      page: 1,
      pageSize: 25,
      totalItems: 0,
      totalPages: 0,
    },
  };

  queryClient.setQueryData(ShipmentQueryKeys.detail(shipment.id), shipment);
  queryClient.setQueryData(ShipmentQueryKeys.list({ page: 1, pageSize: 25 }), list);
  queryClient.setQueryData(
    ShipmentQueryKeys.events(shipment.id, { page: 1, pageSize: 25 }),
    events,
  );

  return queryClient;
}

function createShipment(overrides = {}) {
  return {
    id: "shp-000001",
    reference_number: "REF-000001",
    status: "booked",
    priority: "normal",
    transport_mode: "ocean",
    origin: {
      name: "Origin",
      city: "USNYC",
      country_code: "US",
    },
    destination: {
      name: "Destination",
      city: "DEHAM",
      country_code: "DE",
    },
    stops: [],
    milestones: [],
    exception_ids: [],
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function statusEvent({ id, nextStatus, sequence }) {
  return {
    id,
    type: "shipment.status_changed",
    source: "carrier",
    occurredAt: `2026-01-01T00:0${sequence}:00.000Z`,
    receivedAt: `2026-01-01T00:0${sequence}:00.000Z`,
    sequence,
    payload: {
      shipmentId: "shp-000001",
      previousStatus: "booked",
      nextStatus,
    },
  };
}

function exceptionResolvedEvent({ id, sequence }) {
  return {
    id,
    type: "exception.resolved",
    source: "user",
    occurredAt: `2026-01-01T00:0${sequence}:00.000Z`,
    receivedAt: `2026-01-01T00:0${sequence}:00.000Z`,
    sequence,
    payload: {
      exceptionId: "exc-1",
      shipmentId: "shp-000001",
      resolvedAt: `2026-01-01T00:0${sequence}:00.000Z`,
    },
  };
}
