import { normalizePlainTextInput } from "@/src/shared/security";

export type ShipmentFilterFormValues = {
  status: string;
  port: string;
  voyage: string;
  exception: string;
  search: string;
};

export const defaultShipmentFilterValues: ShipmentFilterFormValues = {
  status: "",
  port: "",
  voyage: "",
  exception: "",
  search: "",
};

const filterParamKeys = ["status", "port", "voyage", "exception", "search"] as const;

export function getValuesFromSearchParams(
  searchParams: URLSearchParams,
): ShipmentFilterFormValues {
  return {
    status: normalizePlainTextInput(searchParams.get("status") ?? "", 80),
    port: normalizePlainTextInput(searchParams.get("port") ?? "", 80),
    voyage: normalizePlainTextInput(searchParams.get("voyage") ?? "", 80),
    exception: normalizePlainTextInput(searchParams.get("exception") ?? "", 80),
    search: normalizePlainTextInput(searchParams.get("search") ?? "", 80),
  };
}

export function toFilterQueryString(
  values: ShipmentFilterFormValues,
  currentSearchParams: URLSearchParams,
): string {
  const params = new URLSearchParams(currentSearchParams.toString());

  filterParamKeys.forEach((key) => params.delete(key));

  setParam(params, "status", values.status);
  setParam(params, "port", values.port);
  setParam(params, "voyage", values.voyage);
  setParam(params, "exception", values.exception);
  setParam(params, "search", values.search);

  return params.toString();
}

function setParam(params: URLSearchParams, key: string, value: string): void {
  const normalizedValue = normalizePlainTextInput(value, 80);

  if (normalizedValue) {
    params.set(key, normalizedValue);
  }
}
