import { getShipmentById, withMockNetwork } from "../../_mock/mock-backend";

interface ShipmentRouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(
  _request: Request,
  context: ShipmentRouteContext,
): Promise<Response> {
  const { id } = await context.params;

  return withMockNetwork(() => getShipmentById(id));
}
