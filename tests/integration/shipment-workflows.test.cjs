const assert = require("node:assert/strict");
const test = require("node:test");
const { QueryClient } = require("@tanstack/react-query");

const { hasPermission } = require("../../src/features/auth/model/authorization.ts");
const { ApplicationError } = require("../../src/shared/errors/application-error.ts");
const { ShipmentQueryKeys } = require("../../src/features/shipments/api/shipment-query-keys.ts");
const { ShipmentRepository } = require("../../src/features/shipments/api/shipments.repository.ts");
const {
  patchResolvedExceptionCaches,
  rollbackResolveExceptionCaches,
  snapshotResolveExceptionCaches,
} = require("../../src/features/shipments/model/resolve-exception-cache.ts");
const {
  getResolutionSubmissionBlocker,
} = require("../../src/features/shipments/model/resolve-exception-policy.ts");
const {
  processRealtimeEvents,
  resetRealtimeEngineStateForTests,
} = require("../../src/features/shipments/realtime/shipment-realtime-engine.tsx");

const listRequest = { page: 1, pageSize: 25 };
const eventsRequest = { page: 1, pageSize: 25 };
const supervisor = {
  id: "usr-ops-supervisor",
  displayName: "Supervisor",
  roles: ["operations-supervisor"],
};
const viewer = {
  id: "usr-shipment-viewer",
  displayName: "Viewer",
  roles: ["shipment-viewer"],
};

test.afterEach(() => {
  resetRealtimeEngineStateForTests();
});

test("live event updates only the affected shipment row and active detail cache", async () => {
  const shipmentOne = createShipment({
    id: "shipment-1",
    reference_number: "REF-1",
    status: "in_transit",
  });
  const shipmentTwo = createShipment({
    id: "shipment-2",
    reference_number: "REF-2",
    status: "pending_pickup",
  });
  const queryClient = createWorkflowQueryClient([shipmentOne, shipmentTwo]);

  const summary = await processRealtimeEvents(queryClient, [
    statusChangedEvent({
      id: "evt-shipment-1-delay",
      nextStatus: "delayed",
      sequence: 1,
      shipmentId: "shipment-1",
    }),
  ]);
  const list = getShipmentList(queryClient);
  const firstRow = list.items.find((shipment) => shipment.id === "shipment-1");
  const secondRow = list.items.find((shipment) => shipment.id === "shipment-2");
  const firstDetail = queryClient.getQueryData(
    ShipmentQueryKeys.detail("shipment-1"),
  );
  const secondDetail = queryClient.getQueryData(
    ShipmentQueryKeys.detail("shipment-2"),
  );
  const firstEvents = getShipmentEvents(queryClient, "shipment-1");
  const secondEvents = getShipmentEvents(queryClient, "shipment-2");

  assert.equal(summary.appliedEventCount, 1);
  assert.equal(firstRow.status, "delayed");
  assert.equal(firstDetail.status, "delayed");
  assert.equal(firstEvents.items[0].id, "evt-shipment-1-delay");
  assert.equal(secondRow, shipmentTwo);
  assert.equal(secondDetail, shipmentTwo);
  assert.equal(secondEvents.items.length, 0);
});

test("authorized online resolution updates list, detail, and event caches together", async () => {
  const queryClient = createWorkflowQueryClient([
    createShipment({
      exception_ids: ["exc-1"],
      status: "exception",
    }),
    createShipment({
      id: "shipment-2",
      reference_number: "REF-2",
      exception_ids: ["exc-other"],
      status: "exception",
    }),
  ]);
  const fetchCalls = installFetchMock(async (url, init) => {
    assert.equal(url, "/api/exceptions/resolve");
    assert.equal(init.method, "POST");
    assert.equal(init.headers["Idempotency-Key"], "resolve-key");

    return Response.json(
      {
        data: {
          exception: {
            id: "exc-1",
            shipment_id: "shipment-1",
            type: "delay",
            status: "resolved",
            severity: "high",
            title: "Late pickup",
            occurred_at: "2026-01-01T00:00:00.000Z",
            resolved_at: "2026-01-01T00:02:00.000Z",
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:02:00.000Z",
          },
        },
      },
      { status: 200 },
    );
  });

  try {
    const result = await submitResolutionWorkflow({
      idempotencyKey: "resolve-key",
      isOffline: false,
      queryClient,
      user: supervisor,
    });
    const detail = queryClient.getQueryData(ShipmentQueryKeys.detail("shipment-1"));
    const list = getShipmentList(queryClient);
    const events = getShipmentEvents(queryClient, "shipment-1");
    const otherRow = list.items.find((shipment) => shipment.id === "shipment-2");

    assert.equal(result.blockedBy, undefined);
    assert.equal(fetchCalls.count(), 1);
    assert.deepEqual(detail.exception_ids, []);
    assert.deepEqual(list.items[0].exception_ids, []);
    assert.deepEqual(otherRow.exception_ids, ["exc-other"]);
    assert.equal(events.items[0].type, "exception.resolved");
    assert.equal(events.items[0].payload.exceptionId, "exc-1");
  } finally {
    fetchCalls.restore();
  }
});

test("resolution server conflict rolls back optimistic cache updates and exposes an application error", async () => {
  const queryClient = createWorkflowQueryClient([
    createShipment({
      exception_ids: ["exc-1"],
      status: "exception",
    }),
  ]);
  const beforeDetail = queryClient.getQueryData(
    ShipmentQueryKeys.detail("shipment-1"),
  );
  const fetchCalls = installFetchMock(async () =>
    Response.json(
      {
        errors: [
          {
            code: "exception_already_resolved",
            message: "Exception already resolved elsewhere.",
          },
        ],
      },
      { status: 409 },
    ),
  );

  try {
    await assert.rejects(
      submitResolutionWorkflow({
        idempotencyKey: "conflict-key",
        isOffline: false,
        queryClient,
        user: supervisor,
      }),
      (error) =>
        error instanceof ApplicationError &&
        error.code === "exceptionResolutionConflict" &&
        error.kind === "conflict",
    );

    assert.equal(fetchCalls.count(), 1);
    assert.deepEqual(
      queryClient.getQueryData(ShipmentQueryKeys.detail("shipment-1")),
      beforeDetail,
    );
    assert.deepEqual(getShipmentList(queryClient).items[0].exception_ids, ["exc-1"]);
    assert.equal(getShipmentEvents(queryClient, "shipment-1").items.length, 0);
  } finally {
    fetchCalls.restore();
  }
});

test("offline and viewer workflows block resolution before mutation or cache writes", async () => {
  const queryClient = createWorkflowQueryClient([
    createShipment({
      exception_ids: ["exc-1"],
      status: "exception",
    }),
  ]);
  const beforeDetail = queryClient.getQueryData(
    ShipmentQueryKeys.detail("shipment-1"),
  );
  const fetchCalls = installFetchMock(async () => {
    throw new Error("Fetch should not be called for blocked workflows.");
  });

  try {
    const offlineResult = await submitResolutionWorkflow({
      idempotencyKey: "offline-key",
      isOffline: true,
      queryClient,
      user: supervisor,
    });
    const viewerResult = await submitResolutionWorkflow({
      idempotencyKey: "viewer-key",
      isOffline: false,
      queryClient,
      user: viewer,
    });

    assert.equal(offlineResult.blockedBy, "offline");
    assert.equal(viewerResult.blockedBy, "forbidden");
    assert.equal(fetchCalls.count(), 0);
    assert.equal(
      queryClient.getQueryData(ShipmentQueryKeys.detail("shipment-1")),
      beforeDetail,
    );
    assert.deepEqual(getShipmentList(queryClient).items[0].exception_ids, ["exc-1"]);
  } finally {
    fetchCalls.restore();
  }
});

async function submitResolutionWorkflow({
  idempotencyKey,
  isOffline,
  queryClient,
  user,
}) {
  const request = {
    exceptionId: "exc-1",
    shipmentId: "shipment-1",
    resolutionNote: "Carrier confirmed recovery plan.",
    idempotencyKey,
  };
  const blocker = getResolutionSubmissionBlocker({
    canResolveException: hasPermission(user, "shipment:resolve-exception"),
    isOffline,
    isResolved: false,
  });

  if (blocker) return { blockedBy: blocker };

  const context = snapshotResolveExceptionCaches(queryClient, request.shipmentId);

  patchResolvedExceptionCaches(
    queryClient,
    request,
    "2026-01-01T00:01:00.000Z",
  );

  try {
    const response = await ShipmentRepository.resolveException(
      request,
      idempotencyKey,
    );

    patchResolvedExceptionCaches(
      queryClient,
      request,
      response.exception.resolved_at ?? "2026-01-01T00:02:00.000Z",
    );

    return { blockedBy: undefined, response };
  } catch (error) {
    rollbackResolveExceptionCaches(queryClient, context);
    throw error;
  }
}

function createWorkflowQueryClient(shipments) {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
      queries: { retry: false },
    },
  });

  queryClient.setQueryData(ShipmentQueryKeys.list(listRequest), {
    items: shipments,
    pageInfo: {
      page: 1,
      pageSize: 25,
      totalItems: shipments.length,
      totalPages: 1,
    },
  });

  shipments.forEach((shipment) => {
    queryClient.setQueryData(ShipmentQueryKeys.detail(shipment.id), shipment);
    queryClient.setQueryData(ShipmentQueryKeys.events(shipment.id, eventsRequest), {
      items: [],
      pageInfo: {
        page: 1,
        pageSize: 25,
        totalItems: 0,
        totalPages: 0,
      },
    });
  });

  return queryClient;
}

function getShipmentList(queryClient) {
  return queryClient.getQueryData(ShipmentQueryKeys.list(listRequest));
}

function getShipmentEvents(queryClient, shipmentId) {
  return queryClient.getQueryData(ShipmentQueryKeys.events(shipmentId, eventsRequest));
}

function createShipment(overrides = {}) {
  return {
    id: "shipment-1",
    reference_number: "REF-1",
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

function statusChangedEvent({ id, nextStatus, sequence, shipmentId }) {
  return {
    id,
    type: "shipment.status_changed",
    source: "carrier",
    occurredAt: `2026-01-01T00:0${sequence}:00.000Z`,
    receivedAt: `2026-01-01T00:0${sequence}:00.000Z`,
    sequence,
    payload: {
      shipmentId,
      previousStatus: "in_transit",
      nextStatus,
    },
  };
}

function installFetchMock(handler) {
  const originalFetch = globalThis.fetch;
  let calls = 0;

  globalThis.fetch = async (url, init = {}) => {
    calls += 1;
    return handler(url, init);
  };

  return {
    count: () => calls,
    restore: () => {
      globalThis.fetch = originalFetch;
    },
  };
}
