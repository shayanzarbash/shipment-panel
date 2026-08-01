"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import {
  defaultLocale,
  getDirection,
  isLocale,
  locales,
  messages,
  type Direction,
  type Locale,
  type TranslationKey,
} from "./config";

type TranslationValues = Record<string, string | number>;

interface LocaleContextValue {
  locale: Locale;
  direction: Direction;
  availableLocales: readonly Locale[];
  changeLocale: (nextLocale: Locale) => void;
  t: (key: TranslationKey, values?: TranslationValues) => string;
}

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = getLocaleFromPathname(pathname);
  const direction = getDirection(locale);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction;
  }, [direction, locale]);

  const changeLocale = useCallback(
    (nextLocale: Locale) => {
      const nextPathname = replaceLocaleInPathname(pathname, nextLocale);
      const queryString = window.location.search;

      router.replace(queryString ? `${nextPathname}${queryString}` : nextPathname, {
        scroll: false,
      });
    },
    [pathname, router],
  );

  const t = useCallback(
    (key: TranslationKey, values?: TranslationValues) => {
      const template = messages[locale][key] ?? messages[defaultLocale][key] ?? key;

      return interpolate(template, values);
    },
    [locale],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      direction,
      availableLocales: locales,
      changeLocale,
      t,
    }),
    [changeLocale, direction, locale, t],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale() {
  const context = useContext(LocaleContext);

  if (!context) {
    throw new Error("useLocale must be used within LocaleProvider");
  }

  return context;
}

export function useTranslations() {
  return useLocale().t;
}

function getLocaleFromPathname(pathname: string): Locale {
  const segment = pathname.split("/").filter(Boolean)[0];

  return isLocale(segment) ? segment : defaultLocale;
}

function replaceLocaleInPathname(pathname: string, nextLocale: Locale): string {
  const segments = pathname.split("/").filter(Boolean);

  if (isLocale(segments[0])) {
    segments[0] = nextLocale;
    return `/${segments.join("/")}`;
  }

  return `/${nextLocale}${pathname === "/" ? "/dashboard" : pathname}`;
}

function interpolate(template: string, values?: TranslationValues): string {
  if (!values) return template;

  return Object.entries(values).reduce(
    (message, [key, value]) => message.replaceAll(`{${key}}`, String(value)),
    template,
  );
}
