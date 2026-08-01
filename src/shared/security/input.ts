const controlCharactersPattern = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function normalizePlainTextInput(
  value: string,
  maxLength: number,
): string {
  return value
    .replace(controlCharactersPattern, "")
    .trim()
    .slice(0, maxLength);
}

export function toSafeRelativeUrl(
  pathname: string,
  queryString?: string,
): string | undefined {
  if (!isSafeRelativePath(pathname)) return undefined;

  return queryString ? `${pathname}?${queryString}` : pathname;
}

function isSafeRelativePath(pathname: string): boolean {
  return pathname.startsWith("/") && !pathname.startsWith("//");
}
