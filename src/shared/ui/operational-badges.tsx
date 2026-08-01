import type { ExceptionSeverity, ShipmentStatus } from "@/src/entities";
import {
  formatExceptionSeverity,
  formatShipmentStatus,
  useTranslations,
} from "@/src/i18n";
import {
  StatusBadge,
  getExceptionSeverityTone,
  getShipmentStatusTone,
} from "./status-badge";

export function ShipmentStatusBadge({ status }: { status: ShipmentStatus }) {
  const t = useTranslations();
  const label = formatShipmentStatus(status, t);

  return (
    <StatusBadge
      aria-label={t("detail.statusLabel", { status: label })}
      tone={getShipmentStatusTone(status)}
    >
      {label}
    </StatusBadge>
  );
}

export function ExceptionSeverityIndicator({
  severity,
}: {
  severity: ExceptionSeverity;
}) {
  const t = useTranslations();
  const label = formatExceptionSeverity(severity, t);

  return (
    <StatusBadge
      aria-label={t("detail.exceptionSeverityLabel", { severity: label })}
      tone={getExceptionSeverityTone(severity)}
    >
      {label}
    </StatusBadge>
  );
}
