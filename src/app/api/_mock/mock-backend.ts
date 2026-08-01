import type {
  ApiListDto,
  ExceptionDto,
  LiveEvent,
  ResolveExceptionRequestDto,
  ResolveExceptionResponseDto,
  ShipmentDto,
  ShipmentEventsRequestDto,
  ShipmentListRequestDto,
} from "@/src/types";

const SHIPMENT_COUNT = 50_000;
const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 500;
const FAILURE_RATE = 0.03;
const MIN_LATENCY_MS = 120;
const MAX_LATENCY_MS = 900;

const statuses = [
  "draft",
  "booked",
  "pending_pickup",
  "in_transit",
  "at_hub",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "returned",
  "delayed",
  "exception",
] as const;

const priorities = ["low", "normal", "high", "urgent"] as const;
const transportModes = ["air", "ocean", "rail", "road", "multimodal"] as const;
const countries = ["US", "DE", "CN", "AE", "IR", "GB", "FR", "JP", "BR", "IN"];
const cities = [
  "New York",
  "Hamburg",
  "Shanghai",
  "Dubai",
  "Tehran",
  "London",
  "Paris",
  "Tokyo",
  "Sao Paulo",
  "Mumbai",
];
const carriers = [
  "Admiral Freight",
  "Northstar Logistics",
  "BlueLine Cargo",
  "Atlas Express",
  "Harbor Link",
];

interface ShipmentRecord {
  shipment: ShipmentDto;
  exceptions: ExceptionDto[];
  events: LiveEvent[];
}

interface ListInput {
  searchParams: URLSearchParams;
}

const records = createShipmentRecords();
const recordsById = new Map(records.map((record) => [record.shipment.id, record]));
const exceptionsById = new Map(
  records.flatMap((record) =>
    record.exceptions.map((exception) => [exception.id, exception] as const),
  ),
);
const resolveResponsesByIdempotencyKey = new Map<
  string,
  ResolveExceptionResponseDto
>();

export async function withMockNetwork<TData>(
  handler: () => TData | Promise<TData>,
): Promise<Response> {
  await randomLatency();

  if (Math.random() < FAILURE_RATE) {
    return jsonError(503, "mock_random_failure", "Mock backend failed randomly");
  }

  try {
    return Response.json({ data: await handler() });
  } catch (error) {
    if (error instanceof MockHttpError) {
      return jsonError(error.status, error.code, error.message);
    }

    return jsonError(500, "mock_internal_error", "Mock backend error");
  }
}

export function getShipments({
  searchParams,
}: ListInput): ApiListDto<ShipmentDto> {
  const request = parseShipmentListRequest(searchParams);
  const filtered = filterShipments(records, request);
  const sorted = sortShipments(filtered, request);

  return paginate(
    sorted.map((record) => record.shipment),
    request,
  );
}

export function getShipmentById(shipmentId: string): ShipmentDto {
  const record = recordsById.get(shipmentId);

  if (!record) {
    throw new MockHttpError(404, "shipment_not_found", "Shipment was not found");
  }

  return record.shipment;
}

export function getShipmentEvents(
  shipmentId: string,
  { searchParams }: ListInput,
): ApiListDto<LiveEvent> {
  const record = recordsById.get(shipmentId);

  if (!record) {
    throw new MockHttpError(404, "shipment_not_found", "Shipment was not found");
  }

  const request = parseShipmentEventsRequest(searchParams);
  const events = request.since
    ? record.events.filter((event) => event.occurredAt >= request.since!)
    : record.events;

  return paginate(events, request);
}

export function resolveException(
  request: ResolveExceptionRequestDto,
  idempotencyKey: string,
): ResolveExceptionResponseDto {
  if (!idempotencyKey) {
    throw new MockHttpError(
      400,
      "missing_idempotency_key",
      "Idempotency key is required",
    );
  }

  const previousResponse = resolveResponsesByIdempotencyKey.get(idempotencyKey);

  if (previousResponse) {
    return previousResponse;
  }

  const exception = exceptionsById.get(request.exceptionId);
  const record = recordsById.get(request.shipmentId);

  if (!record || !exception || exception.shipment_id !== request.shipmentId) {
    throw new MockHttpError(404, "exception_not_found", "Exception was not found");
  }

  if (exception.status === "resolved") {
    throw new MockHttpError(
      409,
      "exception_already_resolved",
      "Exception has already been resolved",
    );
  }

  exception.status = "resolved";
  exception.resolved_at = new Date().toISOString();
  exception.updated_at = exception.resolved_at;

  record.events.unshift({
    id: `evt-${request.exceptionId}-resolved`,
    type: "exception.resolved",
    source: "user",
    occurredAt: exception.resolved_at,
    receivedAt: exception.resolved_at,
    payload: {
      exceptionId: exception.id,
      shipmentId: exception.shipment_id,
      resolvedAt: exception.resolved_at,
    },
  });

  const response = { exception };

  resolveResponsesByIdempotencyKey.set(idempotencyKey, response);

  return response;
}

function createShipmentRecords(): ShipmentRecord[] {
  return Array.from({ length: SHIPMENT_COUNT }, (_, index) => {
    const id = `shp-${String(index + 1).padStart(6, "0")}`;
    const status = statuses[index % statuses.length];
    const priority = priorities[index % priorities.length];
    const transportMode = transportModes[index % transportModes.length];
    const originIndex = index % countries.length;
    const destinationIndex = (index + 3) % countries.length;
    const createdAt = dateFromOffset(-(index % 365));
    const updatedAt = dateFromOffset(-(index % 60));
    const estimatedDeliveryAt = dateFromOffset((index % 21) + 1);
    const hasException = index % 7 === 0 || status === "exception";
    const exceptionId = `exc-${String(index + 1).padStart(6, "0")}`;

    const shipment: ShipmentDto = {
      id,
      reference_number: `ADM-${String(900_000 + index)}`,
      voyage_number: `VOY-${String(1000 + (index % 250))}`,
      status,
      priority,
      transport_mode: transportMode,
      origin: createLocation(originIndex),
      destination: createLocation(destinationIndex),
      shipper: createParty(`shipper-${index % 80}`, `Shipper ${index % 80}`),
      consignee: createParty(
        `consignee-${index % 120}`,
        `Consignee ${index % 120}`,
      ),
      carrier: createParty(
        `carrier-${index % carriers.length}`,
        carriers[index % carriers.length],
      ),
      stops: [
        {
          id: `${id}-pickup`,
          sequence: 1,
          type: "pickup",
          location: createLocation(originIndex),
          planned_at: createdAt,
          actual_at: createdAt,
        },
        {
          id: `${id}-delivery`,
          sequence: 2,
          type: "delivery",
          location: createLocation(destinationIndex),
          planned_at: estimatedDeliveryAt,
          estimated_at: estimatedDeliveryAt,
        },
      ],
      milestones: [
        {
          id: `${id}-created`,
          label: "Shipment created",
          occurred_at: createdAt,
          location: createLocation(originIndex),
          source: "system",
        },
        {
          id: `${id}-updated`,
          label: `Status changed to ${status}`,
          occurred_at: updatedAt,
          location: createLocation(destinationIndex),
          source: "carrier",
        },
      ],
      exception_ids: hasException ? [exceptionId] : [],
      created_at: createdAt,
      updated_at: updatedAt,
      estimated_delivery_at: estimatedDeliveryAt,
      delivered_at: status === "delivered" ? updatedAt : undefined,
    };

    const exceptions = hasException
      ? [createException(exceptionId, id, index, updatedAt)]
      : [];

    return {
      shipment,
      exceptions,
      events: createEvents(shipment, exceptions),
    };
  });
}

function createException(
  id: string,
  shipmentId: string,
  index: number,
  occurredAt: string,
): ExceptionDto {
  const types = [
    "delay",
    "damage",
    "lost",
    "customs_hold",
    "address_issue",
    "capacity_issue",
    "weather",
    "documentation",
    "other",
  ] as const;
  const severities = ["low", "medium", "high", "critical"] as const;

  return {
    id,
    shipment_id: shipmentId,
    type: types[index % types.length],
    status: index % 5 === 0 ? "acknowledged" : "open",
    severity: severities[index % severities.length],
    title: `Shipment exception ${index + 1}`,
    description: "Generated mock exception for API development.",
    occurred_at: occurredAt,
    created_at: occurredAt,
    updated_at: occurredAt,
  };
}

function createEvents(shipment: ShipmentDto, exceptions: ExceptionDto[]): LiveEvent[] {
  const events: LiveEvent[] = [
    {
      id: `${shipment.id}-evt-created`,
      type: "shipment.created",
      source: "system",
      occurredAt: shipment.created_at,
      receivedAt: shipment.created_at,
      payload: { shipment: toDomainShipment(shipment) },
      sequence: 1,
    },
    {
      id: `${shipment.id}-evt-status`,
      type: "shipment.status_changed",
      source: "carrier",
      occurredAt: shipment.updated_at,
      receivedAt: shipment.updated_at,
      payload: {
        shipmentId: shipment.id,
        previousStatus: "booked",
        nextStatus: shipment.status,
      },
      sequence: 2,
    },
  ];

  exceptions.forEach((exception, index) => {
    events.push({
      id: `${exception.id}-evt-created`,
      type: "exception.created",
      source: "system",
      occurredAt: exception.occurred_at,
      receivedAt: exception.occurred_at,
      payload: { exception: toDomainException(exception) },
      sequence: index + 3,
    });
  });

  return events.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

function filterShipments(
  input: ShipmentRecord[],
  request: ShipmentListRequestDto,
): ShipmentRecord[] {
  const search = request.search?.trim().toLowerCase();
  const port = request.port?.trim().toLowerCase();
  const voyage = request.voyage?.trim().toLowerCase();

  return input.filter(({ shipment, exceptions }) => {
    if (search && !matchesShipmentSearch(shipment, search)) return false;
    if (port && !matchesShipmentPort(shipment, port)) return false;
    if (voyage && !shipment.voyage_number?.toLowerCase().includes(voyage)) {
      return false;
    }
    if (request.statuses?.length && !request.statuses.includes(shipment.status)) {
      return false;
    }
    if (
      request.priorities?.length &&
      !request.priorities.includes(shipment.priority)
    ) {
      return false;
    }
    if (
      request.transportModes?.length &&
      !request.transportModes.includes(shipment.transport_mode)
    ) {
      return false;
    }
    if (
      request.originCountryCodes?.length &&
      !request.originCountryCodes.includes(shipment.origin.country_code)
    ) {
      return false;
    }
    if (
      request.destinationCountryCodes?.length &&
      !request.destinationCountryCodes.includes(
        shipment.destination.country_code,
      )
    ) {
      return false;
    }
    if (
      request.carrierIds?.length &&
      !request.carrierIds.includes(shipment.carrier?.id ?? "")
    ) {
      return false;
    }
    if (
      request.customerIds?.length &&
      !request.customerIds.some(
        (customerId) =>
          customerId === shipment.shipper?.id ||
          customerId === shipment.consignee?.id,
      )
    ) {
      return false;
    }
    if (
      request.hasOpenExceptions !== undefined &&
      exceptions.some((exception) => exception.status !== "resolved") !==
        request.hasOpenExceptions
    ) {
      return false;
    }
    if (
      request.exception === "open" &&
      !exceptions.some((exception) => exception.status !== "resolved")
    ) {
      return false;
    }
    if (
      request.exception === "resolved" &&
      !exceptions.some((exception) => exception.status === "resolved")
    ) {
      return false;
    }
    if (request.exception === "none" && exceptions.length > 0) {
      return false;
    }

    return true;
  });
}

function sortShipments(
  input: ShipmentRecord[],
  request: ShipmentListRequestDto,
): ShipmentRecord[] {
  const sortBy = request.sortBy ?? "updatedAt";
  const sortDirection = request.sortDirection ?? "desc";
  const multiplier = sortDirection === "asc" ? 1 : -1;

  return [...input].sort((left, right) => {
    const leftValue = getShipmentSortValue(left.shipment, sortBy);
    const rightValue = getShipmentSortValue(right.shipment, sortBy);

    return leftValue.localeCompare(rightValue) * multiplier;
  });
}

function getShipmentSortValue(
  shipment: ShipmentDto,
  sortBy: NonNullable<ShipmentListRequestDto["sortBy"]>,
): string {
  switch (sortBy) {
    case "referenceNumber":
      return shipment.reference_number;
    case "status":
      return shipment.status;
    case "priority":
      return shipment.priority;
    case "transportMode":
      return shipment.transport_mode;
    case "createdAt":
      return shipment.created_at;
    case "estimatedDeliveryAt":
      return shipment.estimated_delivery_at ?? "";
    case "updatedAt":
    default:
      return shipment.updated_at;
  }
}

function paginate<TItem>(
  items: TItem[],
  request: { page: number; pageSize: number; cursor?: string; limit?: number },
): ApiListDto<TItem> {
  const cursorStart = parseCursor(request.cursor);
  const limit = clampPageSize(request.limit ?? request.pageSize);
  const usesCursor = request.cursor !== undefined || request.limit !== undefined;
  const page = Math.max(DEFAULT_PAGE, request.page || DEFAULT_PAGE);
  const pageSize = clampPageSize(request.pageSize || DEFAULT_PAGE_SIZE);
  const offset = usesCursor ? cursorStart : (page - 1) * pageSize;
  const size = usesCursor ? limit : pageSize;
  const pagedItems = items.slice(offset, offset + size);
  const nextOffset = offset + size;
  const previousOffset = Math.max(0, offset - size);

  return {
    items: pagedItems,
    pageInfo: {
      page: usesCursor ? Math.floor(offset / size) + 1 : page,
      pageSize: size,
      totalItems: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / size)),
      hasNextPage: nextOffset < items.length,
      hasPreviousPage: offset > 0,
    },
    cursorInfo: {
      cursor: request.cursor,
      nextCursor: nextOffset < items.length ? String(nextOffset) : undefined,
      previousCursor: offset > 0 ? String(previousOffset) : undefined,
      limit: size,
      hasNextPage: nextOffset < items.length,
      hasPreviousPage: offset > 0,
    },
  };
}

function parseShipmentListRequest(
  searchParams: URLSearchParams,
): ShipmentListRequestDto {
  return {
    page: getNumber(searchParams, "page", DEFAULT_PAGE),
    pageSize: getNumber(searchParams, "pageSize", DEFAULT_PAGE_SIZE),
    cursor: getOptional(searchParams, "cursor"),
    limit: getOptionalNumber(searchParams, "limit"),
    search: getOptional(searchParams, "search") ?? getOptional(searchParams, "query"),
    port: getOptional(searchParams, "port"),
    voyage: getOptional(searchParams, "voyage"),
    exception: getOptional(searchParams, "exception") as
      | ShipmentListRequestDto["exception"]
      | undefined,
    statuses: getEnumList(searchParams, "statuses", statuses),
    priorities: getEnumList(searchParams, "priorities", priorities),
    transportModes: getEnumList(searchParams, "transportModes", transportModes),
    originCountryCodes: getAll(searchParams, "originCountryCodes"),
    destinationCountryCodes: getAll(searchParams, "destinationCountryCodes"),
    carrierIds: getAll(searchParams, "carrierIds"),
    customerIds: getAll(searchParams, "customerIds"),
    hasOpenExceptions: getOptionalBoolean(searchParams, "hasOpenExceptions"),
    sortBy: getOptional(searchParams, "sortBy") as ShipmentListRequestDto["sortBy"],
    sortDirection: getOptional(searchParams, "sortDirection") as
      | ShipmentListRequestDto["sortDirection"]
      | undefined,
  };
}

function parseShipmentEventsRequest(
  searchParams: URLSearchParams,
): ShipmentEventsRequestDto {
  return {
    page: getNumber(searchParams, "page", DEFAULT_PAGE),
    pageSize: getNumber(searchParams, "pageSize", DEFAULT_PAGE_SIZE),
    cursor: getOptional(searchParams, "cursor"),
    limit: getOptionalNumber(searchParams, "limit"),
    since: getOptional(searchParams, "since"),
  };
}

function matchesShipmentSearch(shipment: ShipmentDto, search: string): boolean {
  return [
    shipment.id,
    shipment.reference_number,
    shipment.voyage_number,
    shipment.status,
    shipment.priority,
    shipment.transport_mode,
    shipment.origin.name,
    shipment.origin.city,
    shipment.origin.country_code,
    shipment.destination.name,
    shipment.destination.city,
    shipment.destination.country_code,
    shipment.carrier?.name,
    shipment.shipper?.name,
    shipment.consignee?.name,
  ].some((value) => value?.toLowerCase().includes(search));
}

function matchesShipmentPort(shipment: ShipmentDto, port: string): boolean {
  return [
    shipment.origin.name,
    shipment.origin.city,
    shipment.origin.country_code,
    shipment.destination.name,
    shipment.destination.city,
    shipment.destination.country_code,
  ].some((value) => value?.toLowerCase().includes(port));
}

function createLocation(index: number): ShipmentDto["origin"] {
  return {
    name: `${cities[index]} Distribution Center`,
    address_line_1: `${100 + index} Logistics Way`,
    city: cities[index],
    country_code: countries[index],
    latitude: 25 + index,
    longitude: 45 + index,
  };
}

function createParty(id: string, name: string): ShipmentDto["carrier"] {
  return {
    id,
    name,
    email: `${id}@example.test`,
  };
}

function toDomainShipment(shipment: ShipmentDto) {
  return {
    id: shipment.id,
    referenceNumber: shipment.reference_number,
    status: shipment.status,
    priority: shipment.priority,
    transportMode: shipment.transport_mode,
    origin: toDomainLocation(shipment.origin),
    destination: toDomainLocation(shipment.destination),
    shipper: shipment.shipper,
    consignee: shipment.consignee,
    carrier: shipment.carrier,
    stops: shipment.stops.map((stop) => ({
      id: stop.id,
      sequence: stop.sequence,
      type: stop.type,
      location: toDomainLocation(stop.location),
      plannedAt: stop.planned_at,
      estimatedAt: stop.estimated_at,
      actualAt: stop.actual_at,
    })),
    milestones: shipment.milestones.map((milestone) => ({
      id: milestone.id,
      label: milestone.label,
      occurredAt: milestone.occurred_at,
      location: milestone.location
        ? toDomainLocation(milestone.location)
        : undefined,
      source: milestone.source,
    })),
    exceptionIds: shipment.exception_ids,
    createdAt: shipment.created_at,
    updatedAt: shipment.updated_at,
    estimatedDeliveryAt: shipment.estimated_delivery_at,
    deliveredAt: shipment.delivered_at,
  };
}

function toDomainException(exception: ExceptionDto) {
  return {
    id: exception.id,
    shipmentId: exception.shipment_id,
    type: exception.type,
    status: exception.status,
    severity: exception.severity,
    title: exception.title,
    description: exception.description,
    occurredAt: exception.occurred_at,
    resolvedAt: exception.resolved_at,
    assignedToUserId: exception.assigned_to_user_id,
    createdAt: exception.created_at,
    updatedAt: exception.updated_at,
  };
}

function toDomainLocation(location: ShipmentDto["origin"]) {
  return {
    name: location.name,
    addressLine1: location.address_line_1,
    addressLine2: location.address_line_2,
    city: location.city,
    region: location.region,
    postalCode: location.postal_code,
    countryCode: location.country_code,
    latitude: location.latitude,
    longitude: location.longitude,
  };
}

function dateFromOffset(days: number): string {
  const date = new Date("2026-07-28T12:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString();
}

function getOptional(
  searchParams: URLSearchParams,
  key: string,
): string | undefined {
  return searchParams.get(key) ?? undefined;
}

function getNumber(
  searchParams: URLSearchParams,
  key: string,
  fallback: number,
): number {
  return getOptionalNumber(searchParams, key) ?? fallback;
}

function getOptionalNumber(
  searchParams: URLSearchParams,
  key: string,
): number | undefined {
  const value = searchParams.get(key);

  if (!value) return undefined;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}

function getOptionalBoolean(
  searchParams: URLSearchParams,
  key: string,
): boolean | undefined {
  const value = searchParams.get(key);

  if (value === "true") return true;
  if (value === "false") return false;

  return undefined;
}

function getAll(searchParams: URLSearchParams, key: string): string[] | undefined {
  const repeated = searchParams.getAll(key);
  const csv = searchParams.get(key)?.split(",") ?? [];
  const values = [...repeated, ...csv].map((value) => value.trim()).filter(Boolean);

  return values.length > 0 ? [...new Set(values)] : undefined;
}

function getEnumList<TValue extends string>(
  searchParams: URLSearchParams,
  key: string,
  allowedValues: readonly TValue[],
): TValue[] | undefined {
  const values = getAll(searchParams, key)?.filter((value): value is TValue =>
    allowedValues.includes(value as TValue),
  );

  return values?.length ? values : undefined;
}

function parseCursor(cursor: string | undefined): number {
  const parsed = Number(cursor);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

function clampPageSize(pageSize: number): number {
  return Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
}

async function randomLatency(): Promise<void> {
  const delayMs =
    MIN_LATENCY_MS +
    Math.floor(Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS));

  await new Promise((resolve) => setTimeout(resolve, delayMs));
}

function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ errors: [{ code, message }] }, { status });
}

class MockHttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "MockHttpError";
    this.status = status;
    this.code = code;
  }
}
