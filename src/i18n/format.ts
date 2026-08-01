"use client";

import { useMemo } from "react";
import { useLocale } from "./locale-provider";

export function useNumberFormatter() {
  const { locale } = useLocale();

  return useMemo(() => new Intl.NumberFormat(locale), [locale]);
}

export function useDateTimeFormatter(options?: Intl.DateTimeFormatOptions) {
  const { locale } = useLocale();
  const serializedOptions = JSON.stringify(options ?? {});

  return useMemo(
    () =>
      new Intl.DateTimeFormat(
        locale,
        JSON.parse(serializedOptions) as Intl.DateTimeFormatOptions,
      ),
    [locale, serializedOptions],
  );
}

export function useLocalizedFormatters() {
  const numberFormatter = useNumberFormatter();
  const dateTimeFormatter = useDateTimeFormatter({
    dateStyle: "medium",
    timeStyle: "short",
  });

  return { numberFormatter, dateTimeFormatter };
}
