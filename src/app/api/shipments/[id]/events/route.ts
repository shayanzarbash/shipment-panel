import { getShipmentEvents, withMockNetwork } from "../../../_mock/mock-backend";

interface ShipmentEventsRouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(
  request: Request,
  context: ShipmentEventsRouteContext,
): Promise<Response> {
  const { id } = await context.params;
  const url = new URL(request.url);

  return withMockNetwork(() =>
    getShipmentEvents(id, { searchParams: url.searchParams }),
  );
}
