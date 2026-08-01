import type {
  ExceptionSeverity,
  ExceptionStatus,
  ShipmentPriority,
  ShipmentStatus,
} from "@/src/entities";

type StatusBadgeTone =
  | "critical"
  | "danger"
  | "neutral"
  | "success"
  | "warning";

interface StatusBadgeProps {
  "aria-label"?: string;
  children: string;
  tone: StatusBadgeTone;
}

export function StatusBadge({
  "aria-label": ariaLabel,
  children,
  tone,
}: StatusBadgeProps) {
  return (
    <span
      aria-label={ariaLabel ?? children}
      className={`inline-flex max-w-full items-center gap-1 rounded border px-2 py-1 text-xs font-medium ${toneClasses[tone]}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dotClasses[tone]}`} />
      <span className="truncate">{children}</span>
    </span>
  );
}

export function getShipmentStatusTone(status: ShipmentStatus): StatusBadgeTone {
  switch (status) {
    case "delivered":
      return "success";
    case "delayed":
    case "returned":
      return "warning";
    case "cancelled":
    case "exception":
      return "danger";
    default:
      return "neutral";
  }
}

export function getShipmentPriorityTone(priority: ShipmentPriority): StatusBadgeTone {
  switch (priority) {
    case "urgent":
      return "critical";
    case "high":
      return "warning";
    case "normal":
      return "neutral";
    case "low":
      return "success";
  }
}

export function getExceptionStatusTone(status: ExceptionStatus): StatusBadgeTone {
  switch (status) {
    case "resolved":
    case "dismissed":
      return "success";
    case "in_progress":
    case "acknowledged":
      return "warning";
    case "open":
      return "danger";
  }
}

export function getExceptionSeverityTone(severity: ExceptionSeverity): StatusBadgeTone {
  switch (severity) {
    case "critical":
      return "critical";
    case "high":
      return "danger";
    case "medium":
      return "warning";
    case "low":
      return "neutral";
  }
}

const toneClasses: Record<StatusBadgeTone, string> = {
  critical: "border-[#9a3412] bg-[#fff7ed] text-[#7c2d12]",
  danger: "border-[#f1c6c6] bg-[#fff7f7] text-[#8a1f1f]",
  neutral: "border-[#cfd6df] bg-[#f9fafb] text-[#3f4b5a]",
  success: "border-[#b7dec6] bg-[#f2fbf5] text-[#17643a]",
  warning: "border-[#efd79a] bg-[#fff8e8] text-[#6f4e00]",
};

const dotClasses: Record<StatusBadgeTone, string> = {
  critical: "bg-[#ea580c]",
  danger: "bg-[#c2410c]",
  neutral: "bg-[#64748b]",
  success: "bg-[#198754]",
  warning: "bg-[#b7791f]",
};
