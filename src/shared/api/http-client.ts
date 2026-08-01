import { ApiError } from "./api-error";
import type { ApiEnvelopeDto, ApiErrorDto, ApiProblemDto } from "@/src/types";

export interface HttpClientOptions {
  baseUrl: string;
  getHeaders?: () => HeadersInit;
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: HeadersInit;
}

export interface JsonRequestOptions<TBody> extends RequestOptions {
  body?: TBody;
}

interface HttpRequestInit extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export class HttpClient {
  private readonly baseUrl: string;
  private readonly getHeaders?: () => HeadersInit;

  constructor(options: HttpClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.getHeaders = options.getHeaders;
  }

  get<TData>(path: string, options?: RequestOptions): Promise<TData> {
    return this.request<TData>(path, { method: "GET", ...options });
  }

  post<TData, TBody>(
    path: string,
    options?: JsonRequestOptions<TBody>,
  ): Promise<TData> {
    return this.request<TData>(path, {
      method: "POST",
      body: options?.body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  patch<TData, TBody>(
    path: string,
    options?: JsonRequestOptions<TBody>,
  ): Promise<TData> {
    return this.request<TData>(path, {
      method: "PATCH",
      body: options?.body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  delete<TData>(path: string, options?: RequestOptions): Promise<TData> {
    return this.request<TData>(path, { method: "DELETE", ...options });
  }

  private async request<TData>(
    path: string,
    init: HttpRequestInit,
  ): Promise<TData> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      headers: {
        "Content-Type": "application/json",
        ...this.getHeaders?.(),
        ...init.headers,
      },
    });

    const payload = await this.parseJson<ApiEnvelopeDto<TData> | ApiProblemDto>(
      response,
    );

    if (!response.ok) {
      throw new ApiError(response.status, this.getErrors(payload));
    }

    return (payload as ApiEnvelopeDto<TData>).data;
  }

  private async parseJson<TPayload>(response: Response): Promise<TPayload> {
    return response.status === 204
      ? ({ data: undefined } as TPayload)
      : ((await response.json()) as TPayload);
  }

  private getErrors(payload: unknown): ApiErrorDto[] {
    if (
      typeof payload === "object" &&
      payload !== null &&
      "errors" in payload &&
      Array.isArray(payload.errors)
    ) {
      return payload.errors as ApiErrorDto[];
    }

    return [{ code: "unknown_error", message: "API request failed" }];
  }
}
