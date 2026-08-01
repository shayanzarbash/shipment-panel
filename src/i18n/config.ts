import enMessages from "./messages/en.json";
import faMessages from "./messages/fa.json";

export const locales = ["en", "fa"] as const;

export type Locale = (typeof locales)[number];
export type Direction = "ltr" | "rtl";
export type Messages = typeof enMessages;
export type TranslationKey = keyof Messages;

export const defaultLocale: Locale = "en";

export const messages: Record<Locale, Messages> = {
  en: enMessages,
  fa: faMessages,
};

export function isLocale(value: string | undefined): value is Locale {
  return locales.includes(value as Locale);
}

export function getDirection(locale: Locale): Direction {
  return locale === "fa" ? "rtl" : "ltr";
}
