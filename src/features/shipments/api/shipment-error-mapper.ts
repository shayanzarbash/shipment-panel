import { ApiError } from "@/src/shared/api/api-error";
import { ApplicationError } from "@/src/shared/errors";

const shipmentNotFoundCodes = new Set(["shipment_not_found"]);
const conflictCodes = new Set([
  "exception_already_resolved",
  "exception_conflict",
  "conflict",
]);

export function toShipmentApplicationError(error: unknown): ApplicationError {
  if (error instanceof ApplicationError) {
    return error;
  }

  if (error instanceof ApiError) {
    const primaryCode = error.errors[0]?.code;
    const primaryMessage = error.errors[0]?.message ?? "Shipment request failed.";

    if (primaryCode && shipmentNotFoundCodes.has(primaryCode)) {
      return new ApplicationError({
        cause: error,
        code: "shipmentNotFound",
        kind: "not_found",
        message: primaryMessage,
      });
    }

    if (primaryCode && conflictCodes.has(primaryCode)) {
      return new ApplicationError({
        cause: error,
        code: "exceptionResolutionConflict",
        kind: "conflict",
        message: primaryMessage,
      });
    }

    if (error.status === 401 || error.status === 403) {
      return new ApplicationError({
        cause: error,
        code: "requestFailed",
        kind: "unauthorized",
        message: primaryMessage,
        recoverable: false,
      });
    }

    if (error.status === 400 || error.status === 422) {
      return new ApplicationError({
        cause: error,
        code: "validationFailed",
        kind: "validation",
        message: primaryMessage,
      });
    }

    return new ApplicationError({
      cause: error,
      code: "requestFailed",
      kind: error.status >= 500 ? "server" : "unknown",
      message: primaryMessage,
    });
  }

  if (isAbortError(error)) {
    return new ApplicationError({
      cause: error,
      code: "requestFailed",
      kind: "network",
      message: "The request was cancelled.",
    });
  }

  return new ApplicationError({
    cause: error,
    code: "requestFailed",
    kind: "network",
    message: "The shipment service is temporarily unavailable.",
  });
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}
