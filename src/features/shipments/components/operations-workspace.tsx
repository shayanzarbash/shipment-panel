"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { LanguageSwitcher } from "@/src/i18n/components/language-switcher";
import { useDateTimeFormatter, useTranslations } from "@/src/i18n";
import { CurrentUserMenu } from "@/src/features/auth";
import { ShipmentFilters } from "./shipment-filters";
import { ShipmentGrid } from "./shipment-grid";
import { NetworkStatusIndicator } from "@/src/shared/network";

const lastSyncDate = new Date("2026-07-28T12:00:00Z");

const ShipmentDetailPanel = dynamic(
  () =>
    import("@/src/features/shipments/components").then(
      (mod) => mod.ShipmentDetailPanel,
    ),
  {
    loading: () => <DetailPanelFallback />,
  },
);

export function OperationsWorkspace() {
  const t = useTranslations();
  const dateTimeFormatter = useDateTimeFormatter({
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <main className="min-h-screen bg-[#f6f7f9] text-[#17202a]">
      <header className="border-b border-[#d8dee6] bg-white">
        <div className="mx-auto flex max-w-[1800px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5b6675]">
              {t("workspace.eyebrow")}
            </p>
            <h1 className="text-2xl font-semibold text-[#17202a]">
              {t("workspace.title")}
            </h1>
          </div>

          <div className="flex flex-col gap-3 text-sm text-[#3f4b5a] sm:flex-row sm:items-center">
            <NetworkStatusIndicator />
            <div className="rounded-md border border-[#cfd6df] bg-[#f9fafb] px-3 py-2">
              <span className="text-[#5b6675]">{t("connection.lastSync")} </span>
              <time dateTime={lastSyncDate.toISOString()}>
                {dateTimeFormatter.format(lastSyncDate)}
              </time>
            </div>
            <CurrentUserMenu />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1800px] gap-4 px-4 py-4 sm:px-6 xl:grid-cols-[280px_minmax(0,1fr)_360px]">
        <Suspense fallback={<FiltersFallback />}>
          <ShipmentFilters />
        </Suspense>
        <Suspense fallback={<GridFallback />}>
          <ShipmentGrid />
        </Suspense>
        <Suspense fallback={<DetailPanelFallback />}>
          <ShipmentDetailPanel />
        </Suspense>
      </div>
    </main>
  );
}

function GridFallback() {
  const t = useTranslations();

  return (
    <section
      aria-label={t("grid.loading")}
      className="flex min-h-[calc(100vh-128px)] flex-col rounded-md border border-[#d8dee6] bg-white"
    >
      <div className="border-b border-[#e2e7ee] px-4 py-3">
        <div className="h-5 w-32 rounded bg-[#d8dee6]" />
        <div className="mt-2 h-4 w-44 rounded bg-[#eef2f6]" />
      </div>
      <div className="grid gap-0">
        {Array.from({ length: 12 }, (_, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-6 border-b border-[#eef2f6]">
            {Array.from({ length: 6 }, (_, columnIndex) => (
              <div key={columnIndex} className="px-3 py-5">
                <div
                  className="h-3 rounded bg-[#e2e7ee]"
                  style={{
                    width: `${80 - ((rowIndex + columnIndex) % 5) * 9}%`,
                  }}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function DetailPanelFallback() {
  const t = useTranslations();

  return (
    <aside
      aria-label={t("detail.loading")}
      className="rounded-md border border-[#d8dee6] bg-white"
    >
      <div className="border-b border-[#e2e7ee] px-4 py-3">
        <div className="h-4 w-32 rounded bg-[#d8dee6]" />
        <div className="mt-2 h-5 w-44 rounded bg-[#eef2f6]" />
      </div>
      <div className="space-y-5 p-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="grid gap-3">
            <div className="h-4 w-24 rounded bg-[#d8dee6]" />
            <div className="h-16 rounded-md bg-[#eef2f6]" />
          </div>
        ))}
      </div>
    </aside>
  );
}

function FiltersFallback() {
  const t = useTranslations();

  return (
    <aside
      aria-label={t("filters.loading")}
      className="rounded-md border border-[#d8dee6] bg-white"
    >
      <div className="border-b border-[#e2e7ee] px-4 py-3">
        <div className="h-4 w-20 rounded bg-[#d8dee6]" />
      </div>
      <div className="grid gap-4 p-4">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="grid gap-2">
            <div className="h-3 w-16 rounded bg-[#d8dee6]" />
            <div className="h-10 rounded-md bg-[#eef2f6]" />
          </div>
        ))}
      </div>
    </aside>
  );
}
