import type {
  ExceptionSeverity,
  ExceptionStatus,
  ExceptionType,
  ShipmentPriority,
  ShipmentStatus,
  ShipmentTransportMode,
} from "@/src/entities";
import type { TranslationKey } from "./config";
import type { useTranslations } from "./locale-provider";

type Translate = ReturnType<typeof useTranslations>;

export function formatShipmentStatus(
  status: ShipmentStatus,
  t: Translate,
): string {
  return t(`shipment.status.${status}` as TranslationKey);
}

export function formatShipmentPriority(
  priority: ShipmentPriority,
  t: Translate,
): string {
  return t(`shipment.priority.${priority}` as TranslationKey);
}

export function formatShipmentTransportMode(
  transportMode: ShipmentTransportMode,
  t: Translate,
): string {
  return t(`shipment.transportMode.${transportMode}` as TranslationKey);
}

export function formatExceptionStatus(
  status: ExceptionStatus,
  t: Translate,
): string {
  return t(`exception.status.${status}` as TranslationKey);
}

export function formatExceptionType(type: ExceptionType, t: Translate): string {
  return t(`exception.type.${type}` as TranslationKey);
}

export function formatExceptionSeverity(
  severity: ExceptionSeverity,
  t: Translate,
): string {
  return t(`exception.severity.${severity}` as TranslationKey);
}
