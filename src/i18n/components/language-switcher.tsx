"use client";

import { useLocale, useTranslations } from "../locale-provider";
import type { Locale } from "../config";

export function LanguageSwitcher() {
  const { availableLocales, changeLocale, locale } = useLocale();
  const t = useTranslations();

  return (
    <label className="flex items-center gap-2 rounded-md border border-[#cfd6df] bg-[#f9fafb] px-3 py-2">
      <span className="text-[#5b6675]">{t("language.label")}</span>
      <select
        aria-label={t("language.label")}
        className="bg-transparent text-sm font-medium text-[#17202a] outline-none"
        onChange={(event) => changeLocale(event.target.value as Locale)}
        value={locale}
      >
        {availableLocales.map((availableLocale) => (
          <option key={availableLocale} value={availableLocale}>
            {t(availableLocale === "fa" ? "language.fa" : "language.en")}
          </option>
        ))}
      </select>
    </label>
  );
}
