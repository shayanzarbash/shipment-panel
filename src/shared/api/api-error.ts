import type { ApiErrorDto } from "@/src/types";

export class ApiError extends Error {
  readonly status: number;
  readonly errors: ApiErrorDto[];

  constructor(status: number, errors: ApiErrorDto[]) {
    super(errors[0]?.message ?? "API request failed");
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}
