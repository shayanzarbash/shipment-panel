import { HttpClient } from "./http-client";

export const apiClient = new HttpClient({
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api",
});
