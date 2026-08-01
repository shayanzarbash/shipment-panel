import { getShipments, withMockNetwork } from "../_mock/mock-backend";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);

  return withMockNetwork(() => getShipments({ searchParams: url.searchParams }));
}
