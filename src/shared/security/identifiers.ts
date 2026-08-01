import { ApplicationError } from "@/src/shared/errors";

const safeIdentifierPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{1,63}$/;

export function sanitizeIdentifier(
  value: string | null | undefined,
): string | undefined {
  const normalizedValue = value?.trim();

  return normalizedValue && safeIdentifierPattern.test(normalizedValue)
    ? normalizedValue
    : undefined;
}

export function assertSafeShipmentId(value: string): string {
  const sanitizedValue = sanitizeIdentifier(value);

  if (!sanitizedValue) {
    throw new ApplicationError({
      code: "validationFailed",
      kind: "validation",
      message: "Invalid shipment identifier.",
      recoverable: false,
    });
  }

  return sanitizedValue;
}

export function encodeSafeShipmentPathSegment(value: string): string {
  return encodeURIComponent(assertSafeShipmentId(value));
}

export function toSafeDomId(prefix: string, value: string): string {
  const sanitizedValue = assertSafeShipmentId(value);

  return `${prefix}-${hashIdentifier(sanitizedValue)}`;
}

function hashIdentifier(value: string): string {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash.toString(36);
}
