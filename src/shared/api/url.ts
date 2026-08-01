export type QueryParamValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | QueryParamValue[];

export type QueryParams = object;

export function toQueryString(params: QueryParams): string {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    appendQueryValue(searchParams, key, value as QueryParamValue);
  });

  const queryString = searchParams.toString();

  return queryString ? `?${queryString}` : "";
}

function appendQueryValue(
  searchParams: URLSearchParams,
  key: string,
  value: QueryParamValue,
): void {
  if (value === undefined || value === null) {
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item) => appendQueryValue(searchParams, key, item));
    return;
  }

  searchParams.append(key, String(value));
}
