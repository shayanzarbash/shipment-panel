"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  defaultShipmentFilterValues,
  getValuesFromSearchParams,
  toFilterQueryString,
  type ShipmentFilterFormValues,
} from "../model/shipment-filter-query";
import { useTranslations, type TranslationKey } from "@/src/i18n";
import { useDebouncedValue } from "@/src/shared/hooks";
import { toSafeRelativeUrl } from "@/src/shared/security";

const statusOptions = [
  { labelKey: "filters.status.any", value: "" },
  { labelKey: "filters.status.booked", value: "booked" },
  { labelKey: "filters.status.pendingPickup", value: "pending_pickup" },
  { labelKey: "filters.status.inTransit", value: "in_transit" },
  { labelKey: "filters.status.atHub", value: "at_hub" },
  { labelKey: "filters.status.outForDelivery", value: "out_for_delivery" },
  { labelKey: "filters.status.delivered", value: "delivered" },
  { labelKey: "filters.status.delayed", value: "delayed" },
  { labelKey: "filters.status.exception", value: "exception" },
];

const exceptionOptions = [
  { labelKey: "filters.exception.any", value: "" },
  { labelKey: "filters.exception.open", value: "open" },
  { labelKey: "filters.exception.resolved", value: "resolved" },
  { labelKey: "filters.exception.none", value: "none" },
];

export function ShipmentFilters() {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const initialValues = useMemo(
    () => getValuesFromSearchParams(searchParams),
    [searchParams],
  );
  const { register, reset, control } = useForm<ShipmentFilterFormValues>({
    defaultValues: initialValues,
  });
  const values = useWatch({ control });
  const debouncedSearch = useDebouncedValue(values.search ?? "", 350);

  useEffect(() => {
    reset(initialValues);
  }, [initialValues, reset]);

  useEffect(() => {
    const nextValues: ShipmentFilterFormValues = {
      status: values.status ?? "",
      port: values.port ?? "",
      voyage: values.voyage ?? "",
      exception: values.exception ?? "",
      search: debouncedSearch,
    };
    const nextQueryString = toFilterQueryString(nextValues, searchParams);
    const currentQueryString = searchParams.toString();

    if (nextQueryString === currentQueryString) {
      return;
    }

    startTransition(() => {
      const nextUrl = toSafeRelativeUrl(pathname, nextQueryString);

      if (nextUrl) {
        router.replace(nextUrl, { scroll: false });
      }
    });
  }, [
    debouncedSearch,
    pathname,
    router,
    searchParams,
    startTransition,
    values.exception,
    values.port,
    values.status,
    values.voyage,
  ]);

  return (
    <aside
      aria-labelledby="shipment-filters-heading"
      className="rounded-md border border-[#d8dee6] bg-white"
    >
      <div className="border-b border-[#e2e7ee] px-4 py-3">
        <h2
          id="shipment-filters-heading"
          className="text-sm font-semibold text-[#17202a]"
        >
          {t("filters.title")}
        </h2>
      </div>

      <form
        className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-1"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            reset(defaultShipmentFilterValues);
          }
        }}
      >
        <fieldset className="contents">
          <legend className="sr-only">{t("filters.title")}</legend>

          <div className="grid gap-2">
          <label
            className="text-xs font-medium text-[#5b6675]"
            htmlFor="shipment-filter-search"
          >
            {t("filters.search")}
          </label>
          <input
            {...register("search")}
            className="h-10 rounded-md border border-[#cfd6df] bg-white px-3 text-sm outline-none focus:border-[#476887] focus:ring-2 focus:ring-[#c8d7e4]"
            id="shipment-filter-search"
            placeholder={t("filters.searchPlaceholder")}
            type="search"
          />
        </div>

        <div className="grid gap-2">
          <label
            className="text-xs font-medium text-[#5b6675]"
            htmlFor="shipment-filter-status"
          >
            {t("filters.status")}
          </label>
          <select
            {...register("status")}
            className="h-10 rounded-md border border-[#cfd6df] bg-white px-3 text-sm outline-none focus:border-[#476887] focus:ring-2 focus:ring-[#c8d7e4]"
            id="shipment-filter-status"
          >
            {statusOptions.map((option) => (
              <option key={option.labelKey} value={option.value}>
                {t(option.labelKey as TranslationKey)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-2">
          <label
            className="text-xs font-medium text-[#5b6675]"
            htmlFor="shipment-filter-port"
          >
            {t("filters.port")}
          </label>
          <input
            {...register("port")}
            className="h-10 rounded-md border border-[#cfd6df] bg-white px-3 text-sm uppercase outline-none focus:border-[#476887] focus:ring-2 focus:ring-[#c8d7e4]"
            id="shipment-filter-port"
            placeholder={t("filters.portPlaceholder")}
            type="text"
          />
        </div>

        <div className="grid gap-2">
          <label
            className="text-xs font-medium text-[#5b6675]"
            htmlFor="shipment-filter-voyage"
          >
            {t("filters.voyage")}
          </label>
          <input
            {...register("voyage")}
            className="h-10 rounded-md border border-[#cfd6df] bg-white px-3 text-sm uppercase outline-none focus:border-[#476887] focus:ring-2 focus:ring-[#c8d7e4]"
            id="shipment-filter-voyage"
            placeholder={t("filters.voyagePlaceholder")}
            type="text"
          />
        </div>

        <div className="grid gap-2">
          <label
            className="text-xs font-medium text-[#5b6675]"
            htmlFor="shipment-filter-exception"
          >
            {t("filters.exception")}
          </label>
          <select
            {...register("exception")}
            className="h-10 rounded-md border border-[#cfd6df] bg-white px-3 text-sm outline-none focus:border-[#476887] focus:ring-2 focus:ring-[#c8d7e4]"
            id="shipment-filter-exception"
          >
            {exceptionOptions.map((option) => (
              <option key={option.labelKey} value={option.value}>
                {t(option.labelKey as TranslationKey)}
              </option>
            ))}
          </select>
        </div>

        <button
          className="h-10 rounded-md border border-[#cfd6df] bg-[#f9fafb] px-3 text-sm font-medium text-[#17202a] transition-colors hover:bg-[#eef2f6]"
          onClick={() => reset(defaultShipmentFilterValues)}
          type="button"
        >
          {t("filters.clear")}
        </button>
        </fieldset>
      </form>
    </aside>
  );
}
