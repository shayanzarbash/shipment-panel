"use client";

import { useSearchParams } from "next/navigation";
import {
  memo,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuthorization } from "@/src/features/auth";
import { useResolveException, useShipment, useShipmentEvents } from "../hooks";
import type { Exception } from "@/src/entities";
import type { LiveEvent, ShipmentDto } from "@/src/types";
import {
  formatExceptionSeverity,
  formatExceptionStatus,
  formatExceptionType,
  formatShipmentPriority,
  formatShipmentStatus,
  formatShipmentTransportMode,
  useDateTimeFormatter,
  useTranslations,
} from "@/src/i18n";
import {
  StatusBadge,
  getExceptionSeverityTone,
  getExceptionStatusTone,
  getShipmentPriorityTone,
  getShipmentStatusTone,
} from "@/src/shared/ui";
import { useNetworkStatus } from "@/src/shared/network";
import { sanitizeIdentifier } from "@/src/shared/security";
import { ResolutionForm } from "./resolution-form";

const eventPageRequest = {
  page: 1,
  pageSize: 25,
};

export const ShipmentDetailPanel = memo(function ShipmentDetailPanel() {
  const t = useTranslations();
  const { isOffline, isReconnecting } = useNetworkStatus();
  const dateTimeFormatter = useDateTimeFormatter({
    dateStyle: "medium",
    timeStyle: "short",
  });
  const searchParams = useSearchParams();
  const shipmentId = sanitizeIdentifier(searchParams.get("shipmentId")) ?? "";
  const shipmentQuery = useShipment(shipmentId);
  const eventsQuery = useShipmentEvents(shipmentId, eventPageRequest);
  const shipment = shipmentQuery.data;
  const events = useMemo(() => eventsQuery.data?.items ?? [], [eventsQuery.data]);
  const deferredEvents = useDeferredValue(events);
  const timeline = useMemo(
    () => buildTimeline(shipment, deferredEvents, t),
    [deferredEvents, shipment, t],
  );
  const exceptions = useMemo(() => getExceptions(deferredEvents), [deferredEvents]);
  const previousFirstEventIdRef = useRef<string | undefined>(undefined);
  const [eventsAnnouncement, setEventsAnnouncement] = useState("");
  const lastSuccessfulSync =
    shipmentQuery.dataUpdatedAt > 0
      ? dateTimeFormatter.format(new Date(shipmentQuery.dataUpdatedAt))
      : undefined;

  useEffect(() => {
    const firstEventId = events[0]?.id;

    if (!firstEventId) return;

    if (
      previousFirstEventIdRef.current &&
      previousFirstEventIdRef.current !== firstEventId
    ) {
      setEventsAnnouncement(t("detail.eventsUpdated"));
    }

    previousFirstEventIdRef.current = firstEventId;
  }, [events, t]);

  if (!shipmentId) {
    return (
      <DetailShell>
        <div className="flex min-h-[360px] items-center justify-center p-6 text-center">
          <div>
            <h2 className="text-sm font-semibold text-[#17202a]">
              {t("detail.emptyTitle")}
            </h2>
            <p className="mt-2 text-sm text-[#5b6675]">
              {t("detail.emptyDescription")}
            </p>
          </div>
        </div>
      </DetailShell>
    );
  }

  if (shipmentQuery.isLoading) {
    return (
      <DetailShell>
        <DetailLoading />
      </DetailShell>
    );
  }

  if ((shipmentQuery.isError || !shipment) && !(isOffline && shipment)) {
    return (
      <DetailShell>
        <div className="flex min-h-[360px] items-center justify-center p-6 text-center">
          <div>
            <h2 className="text-sm font-semibold text-[#8a1f1f]">
              {isOffline ? t("network.noCachedDetailTitle") : t("detail.errorTitle")}
            </h2>
            <p className="mt-2 text-sm text-[#6f3b3b]">
              {isOffline
                ? t("network.noCachedDetailDescription")
                : t("detail.errorDescription")}
            </p>
            <button
              className="mt-4 rounded-md border border-[#8a1f1f] px-3 py-2 text-sm font-medium text-[#8a1f1f]"
              disabled={isOffline}
              onClick={() => void shipmentQuery.refetch()}
              type="button"
            >
              {t("detail.retry")}
            </button>
          </div>
        </div>
      </DetailShell>
    );
  }

  return (
    <DetailShell>
      <p aria-live="polite" className="sr-only">
        {eventsAnnouncement}
      </p>
      <div className="border-b border-[#e2e7ee] px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#5b6675]">
          {t("detail.title")}
        </p>
        <h2 className="mt-1 text-lg font-semibold text-[#17202a]">
          {shipment.reference_number}
        </h2>
        {isOffline ? (
          <p className="mt-2 rounded-md border border-[#efd79a] bg-[#fff8e8] px-3 py-2 text-sm text-[#6f4e00]">
            {lastSuccessfulSync
              ? t("network.cachedDataWithTime", { date: lastSuccessfulSync })
              : t("network.cachedData")}
          </p>
        ) : isReconnecting ? (
          <p className="mt-2 rounded-md border border-[#b8c2cf] bg-[#eef2f6] px-3 py-2 text-sm text-[#3f4b5a]">
            {t("network.refreshing")}
          </p>
        ) : null}
      </div>

      <div className="space-y-5 p-4">
        <section aria-labelledby="current-status-heading">
          <h3
            id="current-status-heading"
            className="text-sm font-semibold text-[#17202a]"
          >
            {t("detail.currentStatus")}
          </h3>
          <div className="mt-3 rounded-md border border-[#d8dee6] bg-[#f9fafb] p-3">
            <div className="text-base font-semibold text-[#17202a]">
              <StatusBadge
                aria-label={t("detail.statusLabel", {
                  status: formatShipmentStatus(shipment.status, t),
                })}
                tone={getShipmentStatusTone(shipment.status)}
              >
                {formatShipmentStatus(shipment.status, t)}
              </StatusBadge>
            </div>
            <p className="mt-1 text-sm text-[#5b6675]">
              {t("detail.updated", {
                date: formatDateTime(shipment.updated_at, dateTimeFormatter),
              })}
            </p>
          </div>
        </section>

        <section aria-labelledby="metadata-heading">
          <h3
            id="metadata-heading"
            className="text-sm font-semibold text-[#17202a]"
          >
            {t("detail.metadata")}
          </h3>
          <dl className="mt-3 grid gap-3 text-sm">
            <MetadataItem
              label={t("detail.mode")}
              value={formatShipmentTransportMode(shipment.transport_mode, t)}
            />
            <MetadataItem
              label={t("detail.priority")}
              value={
                <StatusBadge tone={getShipmentPriorityTone(shipment.priority)}>
                  {formatShipmentPriority(shipment.priority, t)}
                </StatusBadge>
              }
            />
            <MetadataItem label={t("detail.carrier")} value={shipment.carrier?.name} />
            <MetadataItem label={t("detail.origin")} value={formatLocation(shipment.origin)} />
            <MetadataItem
              label={t("detail.destination")}
              value={formatLocation(shipment.destination)}
            />
            <MetadataItem
              label={t("detail.estimatedDelivery")}
              value={formatDateTime(shipment.estimated_delivery_at, dateTimeFormatter)}
            />
          </dl>
        </section>

        <section aria-labelledby="exceptions-heading">
          <div className="flex items-center justify-between gap-3">
            <h3
              id="exceptions-heading"
              className="text-sm font-semibold text-[#17202a]"
            >
              {t("detail.exceptions")}
            </h3>
            <span
              aria-label={t("detail.exceptionCount", {
                count: shipment.exception_ids.length,
              })}
              className="rounded-md border border-[#cfd6df] bg-[#f9fafb] px-2 py-1 text-xs text-[#5b6675]"
            >
              {shipment.exception_ids.length}
            </span>
          </div>

          <div className="mt-3 space-y-3">
            {exceptions.length > 0 ? (
              exceptions.map((exception) => (
                <article
                  key={exception.id}
                  className="rounded-md border border-[#d8dee6] bg-white p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-medium text-[#17202a]">
                        {exception.title}
                      </h4>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5b6675]">
                        <span>{formatExceptionType(exception.type, t)}</span>
                        <StatusBadge
                          aria-label={t("detail.exceptionSeverityLabel", {
                            severity: formatExceptionSeverity(exception.severity, t),
                          })}
                          tone={getExceptionSeverityTone(exception.severity)}
                        >
                          {formatExceptionSeverity(exception.severity, t)}
                        </StatusBadge>
                      </p>
                    </div>
                    <StatusBadge
                      aria-label={t("detail.exceptionStatusLabel", {
                        status: formatExceptionStatus(exception.status, t),
                      })}
                      tone={getExceptionStatusTone(exception.status)}
                    >
                      {formatExceptionStatus(exception.status, t)}
                    </StatusBadge>
                  </div>
                  <ResolveExceptionForm
                    exception={exception}
                    isOffline={isOffline}
                    shipmentId={shipment.id}
                  />
                </article>
              ))
            ) : (
              <p className="rounded-md border border-[#d8dee6] bg-[#f9fafb] p-3 text-sm text-[#5b6675]">
                {t("detail.noExceptionDetail")}
              </p>
            )}
          </div>
        </section>

        <section aria-labelledby="timeline-heading">
          <div className="flex items-center justify-between gap-3">
            <h3
              id="timeline-heading"
              className="text-sm font-semibold text-[#17202a]"
            >
              {t("detail.timeline")}
            </h3>
            {eventsQuery.isFetching ? (
              <span className="text-xs text-[#5b6675]">
                {t("detail.loadingEvents")}
              </span>
            ) : null}
          </div>

          <ol className="mt-4 space-y-4">
            {timeline.map((item) => (
              <li key={item.id} className="grid grid-cols-[14px_1fr] gap-3">
                <span
                  aria-hidden="true"
                  className="mt-1 h-3.5 w-3.5 rounded-full bg-[#476887]"
                />
                <div>
                  <p className="text-sm font-medium text-[#17202a]">
                    {item.label}
                  </p>
                  <p className="mt-1 text-xs text-[#5b6675]">
                    {formatDateTime(item.occurredAt, dateTimeFormatter)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </DetailShell>
  );
});

function ResolveExceptionForm({
  exception,
  isOffline,
  shipmentId,
}: {
  exception: Exception;
  isOffline: boolean;
  shipmentId: string;
}) {
  const t = useTranslations();
  const { can } = useAuthorization();
  const resolveException = useResolveException();
  const isResolved = exception.status === "resolved";
  const canResolveException = can("shipment:resolve-exception");

  return (
    <ResolutionForm
      canResolveException={canResolveException}
      exceptionId={exception.id}
      isOffline={isOffline}
      isPending={resolveException.isPending}
      isResolved={isResolved}
      messages={{
        alreadyResolved: t("resolve.alreadyResolved"),
        conflict: t("resolve.conflict"),
        failed: t("resolve.failed"),
        fieldset: t("resolve.fieldset"),
        networkReadOnly: t("network.readOnly"),
        networkReadOnlyAction: t("network.readOnlyAction"),
        networkUnavailable: t("network.mutationsDisabled"),
        note: t("resolve.note"),
        noteMaxLength: t("resolve.noteMaxLength"),
        noteMinLength: t("resolve.noteMinLength"),
        noteRequired: t("resolve.noteRequired"),
        notAllowed: t("auth.notAllowed"),
        permissionDenied: t("auth.resolveForbidden"),
        resolved: t("resolve.resolved"),
        submit: t("resolve.submit"),
        submitting: t("resolve.submitting"),
        success: t("resolve.success"),
        unsaved: t("resolve.unsaved"),
      }}
      onResolve={(resolutionNote) =>
        resolveException.mutateAsync({
          exceptionId: exception.id,
          shipmentId,
          resolutionNote,
          idempotencyKey: createIdempotencyKey(),
        })
      }
    />
  );
}

function DetailShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations();

  return (
    <aside
      aria-label={t("detail.panelLabel")}
      className="rounded-md border border-[#d8dee6] bg-white"
    >
      {children}
    </aside>
  );
}

function DetailLoading() {
  return (
    <div className="space-y-5 p-4">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="grid gap-3">
          <div className="h-4 w-28 rounded bg-[#d8dee6]" />
          <div className="h-16 rounded-md bg-[#eef2f6]" />
        </div>
      ))}
    </div>
  );
}

function MetadataItem({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  const t = useTranslations();

  return (
    <div className="grid grid-cols-[120px_1fr] gap-3 border-b border-[#eef2f6] pb-2">
      <dt className="text-[#5b6675]">{label}</dt>
      <dd className="min-w-0 truncate font-medium text-[#17202a]">
        {value || t("detail.notAvailable")}
      </dd>
    </div>
  );
}

function buildTimeline(
  shipment: ShipmentDto | undefined,
  events: LiveEvent[],
  t: ReturnType<typeof useTranslations>,
) {
  const milestones =
    shipment?.milestones.map((milestone) => ({
      id: milestone.id,
      label: milestone.label,
      occurredAt: milestone.occurred_at,
    })) ?? [];
  const eventItems = events.map((event) => ({
    id: event.id,
    label: getEventLabel(event, t),
    occurredAt: event.occurredAt,
  }));

  return [...eventItems, ...milestones].sort((left, right) =>
    right.occurredAt.localeCompare(left.occurredAt),
  );
}

function getExceptions(events: LiveEvent[]): Exception[] {
  const exceptionsById = new Map<string, Exception>();

  [...events].reverse().forEach((event) => {
    if (event.type === "exception.created" || event.type === "exception.updated") {
      exceptionsById.set(event.payload.exception.id, event.payload.exception);
      return;
    }

    if (event.type === "exception.resolved") {
      const exception = exceptionsById.get(event.payload.exceptionId);

      if (exception) {
        exceptionsById.set(exception.id, {
          ...exception,
          status: "resolved",
          resolvedAt: event.payload.resolvedAt,
          updatedAt: event.payload.resolvedAt,
        });
      }
    }
  });

  return Array.from(exceptionsById.values());
}

function getEventLabel(
  event: LiveEvent,
  t: ReturnType<typeof useTranslations>,
): string {
  switch (event.type) {
    case "shipment.created":
      return t("events.shipmentCreated");
    case "shipment.updated":
      return t("events.shipmentUpdated");
    case "shipment.status_changed":
      return t("events.statusChanged", {
        status: formatShipmentStatus(event.payload.nextStatus, t),
      });
    case "shipment.milestone_added":
      return event.payload.milestone.label;
    case "shipment.deleted":
      return t("events.shipmentDeleted");
    case "shipment.eta_updated":
      return t("events.etaUpdated");
    case "shipment.port_changed":
      return t("events.portChanged", { port: event.payload.nextPort });
    case "shipment.hold_added":
      return t("events.holdAdded", { reason: event.payload.reason });
    case "exception.created":
      return t("events.exceptionCreated", {
        title: event.payload.exception.title,
      });
    case "exception.updated":
      return t("events.exceptionUpdated", {
        title: event.payload.exception.title,
      });
    case "exception.resolved":
      return t("events.exceptionResolved");
  }
}

function formatLocation(location: ShipmentDto["origin"]): string {
  return [location.city, location.country_code].filter(Boolean).join(", ");
}

function formatDateTime(
  value: string | undefined,
  formatter: Intl.DateTimeFormat,
): string {
  if (!value) return "";

  return formatter.format(new Date(value));
}

function createIdempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `resolve-${Date.now()}`;
}
