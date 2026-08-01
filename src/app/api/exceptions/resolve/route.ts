import { resolveException, withMockNetwork } from "../../_mock/mock-backend";
import type { ResolveExceptionRequestDto } from "@/src/types";

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json()) as ResolveExceptionRequestDto;
  const idempotencyKey = request.headers.get("Idempotency-Key") ?? "";

  return withMockNetwork(() => resolveException(body, idempotencyKey));
}
