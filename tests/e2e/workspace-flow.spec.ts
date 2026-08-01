import { expect, test, type Page, type Route } from "@playwright/test";

const exceptionShipment = createShipment({
  exception_ids: ["exception-1"],
  id: "shipment-1",
  reference_number: "REF-EXC-001",
  status: "exception",
});
const normalShipment = createShipment({
  id: "shipment-2",
  reference_number: "REF-NORMAL-001",
  status: "booked",
});
const exception = {
  id: "exception-1",
  shipmentId: "shipment-1",
  type: "delay",
  status: "open",
  severity: "high",
  title: "Late carrier pickup",
  description: "Carrier missed the planned pickup window.",
  occurredAt: "2026-01-01T00:05:00.000Z",
  createdAt: "2026-01-01T00:05:00.000Z",
  updatedAt: "2026-01-01T00:05:00.000Z",
};

test("complete workspace flow filters, opens, receives live update, and resolves an exception", async ({
  page,
}) => {
  await installShipmentApiMocks(page);
  await page.addInitScript(() => {
    window.localStorage.clear();
    window.localStorage.setItem("shipment-ops.e2e-realtime", "true");
  });

  await test.step("open workspace", async () => {
    await expect(async () => {
      const response = await page.goto("/en/dashboard");

      expect(response?.ok()).toBe(true);
    }).toPass({
      timeout: 30_000,
    });

    await expect(page.getByRole("heading", { name: "Operations Workspace" })).toBeVisible();
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByRole("row", { name: /REF-EXC-001/ })).toBeVisible();
    await expect(page.getByRole("row", { name: /REF-NORMAL-001/ })).toBeVisible();
    await expect(page.getByText("Could not load shipments")).toHaveCount(0);
    await expect(page.getByText("Application error")).toHaveCount(0);
    await expect.poll(
      async () =>
        page.evaluate(
          () => window.__shipmentOpsE2ERealtimeReady === true,
        ),
      { message: "E2E realtime event listener is registered" },
    ).toBe(true);
  });

  await test.step("filter exception shipments", async () => {
    const statusFilter = page.getByLabel("Status", { exact: true });
    const filteredShipmentsResponse = waitForShipmentsResponse(page, {
      statuses: ["exception"],
    });

    await statusFilter.selectOption("exception");
    await filteredShipmentsResponse;

    await expect(statusFilter).toHaveValue("exception");
    await expect(page).toHaveURL(/status=exception/);
    await expect(page.getByRole("row", { name: /REF-EXC-001/ })).toBeVisible();
    await expect(page.getByRole("row", { name: /REF-NORMAL-001/ })).toHaveCount(0);
  });

  await test.step("open exception shipment", async () => {
    const selectedRow = page.getByRole("row", { name: /REF-EXC-001/ });
    const detailResponse = waitForShipmentDetailResponse(page, "shipment-1");
    const eventsResponse = waitForShipmentEventsResponse(page, "shipment-1");

    await selectedRow.click();
    await Promise.all([detailResponse, eventsResponse]);

    await expect(page).toHaveURL(/shipmentId=shipment-1/);
    await expect(page.getByRole("complementary", { name: "Shipment detail panel" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "REF-EXC-001" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Late carrier pickup" })).toBeVisible();
    await expect(page.getByLabel("Exception severity: High")).toBeVisible();
  });

  await test.step("receive live update", async () => {
    await page.evaluate(() => {
      window.dispatchEvent(
        new CustomEvent("shipment:e2e-live-event", {
          detail: {
            id: "live-status-10",
            type: "shipment.status_changed",
            source: "carrier",
            occurredAt: "2026-01-01T00:10:00.000Z",
            receivedAt: "2026-01-01T00:10:00.000Z",
            sequence: 1,
            payload: {
              shipmentId: "shipment-1",
              previousStatus: "exception",
              nextStatus: "delayed",
            },
          },
        }),
      );
    });

    await expect(
      page
        .getByRole("region", { name: "Current Status" })
        .getByLabel("Shipment status: Delayed"),
    ).toBeVisible();
    await expect(page.getByText("Live shipment events updated.")).toBeAttached();
    await expect(page).toHaveURL(/shipmentId=shipment-1/);
  });

  await test.step("resolve exception", async () => {
    const resolveResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());

      return (
        url.pathname === "/api/exceptions/resolve" &&
        response.request().method() === "POST" &&
        response.ok()
      );
    });

    await page.getByLabel("Resolution note").fill(
      "Carrier confirmed recovery plan and pickup has been rescheduled.",
    );
    await page.getByRole("button", { name: "Resolve exception" }).click();
    await resolveResponse;

    await expect(page.getByText("Exception resolved successfully.")).toBeAttached();
    await expect(page.getByRole("button", { name: "Resolved" })).toBeVisible();
    await expect(page.getByLabel("Exception status: Resolved")).toBeVisible();
    await expect(page.getByRole("heading", { name: "REF-EXC-001" })).toBeVisible();
  });
});

async function installShipmentApiMocks(page: Page): Promise<void> {
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (url.pathname === "/api/shipments") {
      await fulfillJson(route, {
        items: url.searchParams.getAll("statuses").includes("exception")
          ? [exceptionShipment]
          : [exceptionShipment, normalShipment],
        pageInfo: {
          page: 1,
          pageSize: 250,
          totalItems: url.searchParams.getAll("statuses").includes("exception")
            ? 1
            : 2,
          totalPages: 1,
        },
      });
      return;
    }

    if (url.pathname === "/api/shipments/shipment-1") {
      await fulfillJson(route, exceptionShipment);
      return;
    }

    if (url.pathname === "/api/shipments/shipment-1/events") {
      await fulfillJson(route, {
        items: [
          {
            id: "exception-created-1",
            type: "exception.created",
            source: "system",
            occurredAt: exception.occurredAt,
            receivedAt: exception.occurredAt,
            sequence: 1,
            payload: { exception },
          },
        ],
        pageInfo: {
          page: 1,
          pageSize: 25,
          totalItems: 1,
          totalPages: 1,
        },
      });
      return;
    }

    if (
      url.pathname === "/api/exceptions/resolve" &&
      request.method() === "POST"
    ) {
      const body = await request.postDataJSON();

      expect(body).toMatchObject({
        exceptionId: "exception-1",
        resolutionNote:
          "Carrier confirmed recovery plan and pickup has been rescheduled.",
        shipmentId: "shipment-1",
      });

      await fulfillJson(route, {
        exception: {
          id: "exception-1",
          shipment_id: "shipment-1",
          type: "delay",
          status: "resolved",
          severity: "high",
          title: "Late carrier pickup",
          description: "Carrier missed the planned pickup window.",
          occurred_at: "2026-01-01T00:05:00.000Z",
          resolved_at: "2026-01-01T00:11:00.000Z",
          created_at: "2026-01-01T00:05:00.000Z",
          updated_at: "2026-01-01T00:11:00.000Z",
        },
      });
      return;
    }

    await route.fulfill({
      contentType: "application/json",
      json: {
        errors: [
          {
            code: "unexpected_e2e_request",
            message: `Unexpected E2E request: ${request.method()} ${url.pathname}`,
          },
        ],
      },
      status: 404,
    });
  });
}

function waitForShipmentsResponse(
  page: Page,
  { statuses }: { statuses: string[] },
) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());

    return (
      url.pathname === "/api/shipments" &&
      statuses.join(",") === url.searchParams.getAll("statuses").join(",") &&
      response.ok()
    );
  });
}

function waitForShipmentDetailResponse(page: Page, shipmentId: string) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());

    return url.pathname === `/api/shipments/${shipmentId}` && response.ok();
  });
}

function waitForShipmentEventsResponse(page: Page, shipmentId: string) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());

    return (
      url.pathname === `/api/shipments/${shipmentId}/events` && response.ok()
    );
  });
}

async function fulfillJson(route: Route, data: unknown): Promise<void> {
  await route.fulfill({
    contentType: "application/json",
    json: { data },
    status: 200,
  });
}

function createShipment(overrides: Partial<ShipmentDto> = {}): ShipmentDto {
  return {
    carrier: {
      id: "carrier-1",
      name: "Admiral Freight",
    },
    created_at: "2026-01-01T00:00:00.000Z",
    destination: {
      city: "DEHAM",
      country_code: "DE",
      name: "Hamburg Port",
    },
    exception_ids: [],
    id: "shipment-1",
    milestones: [],
    origin: {
      city: "USNYC",
      country_code: "US",
      name: "New York Port",
    },
    priority: "normal",
    reference_number: "REF-001",
    status: "booked",
    stops: [],
    transport_mode: "ocean",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

interface ShipmentDto {
  carrier?: {
    id: string;
    name: string;
  };
  created_at: string;
  destination: {
    city?: string;
    country_code: string;
    name: string;
  };
  exception_ids: string[];
  id: string;
  milestones: unknown[];
  origin: {
    city?: string;
    country_code: string;
    name: string;
  };
  priority: "normal";
  reference_number: string;
  status: "booked" | "delayed" | "exception";
  stops: unknown[];
  transport_mode: "ocean";
  updated_at: string;
}
