export type ApplicationErrorKind =
  | "conflict"
  | "network"
  | "not_found"
  | "server"
  | "unauthorized"
  | "unknown"
  | "validation";

export type ApplicationErrorCode =
  | "exceptionAlreadyResolved"
  | "exceptionResolutionConflict"
  | "networkOffline"
  | "requestFailed"
  | "shipmentNotFound"
  | "validationFailed";

export interface ApplicationErrorOptions {
  cause?: unknown;
  code: ApplicationErrorCode;
  kind: ApplicationErrorKind;
  message: string;
  recoverable?: boolean;
}

export class ApplicationError extends Error {
  readonly code: ApplicationErrorCode;
  readonly kind: ApplicationErrorKind;
  readonly recoverable: boolean;
  override readonly cause?: unknown;

  constructor({
    cause,
    code,
    kind,
    message,
    recoverable = true,
  }: ApplicationErrorOptions) {
    super(message);
    this.name = "ApplicationError";
    this.cause = cause;
    this.code = code;
    this.kind = kind;
    this.recoverable = recoverable;
  }
}

export function isApplicationError(error: unknown): error is ApplicationError {
  return error instanceof ApplicationError;
}

export function isApplicationErrorCode(
  error: unknown,
  code: ApplicationErrorCode,
): boolean {
  return isApplicationError(error) && error.code === code;
}
