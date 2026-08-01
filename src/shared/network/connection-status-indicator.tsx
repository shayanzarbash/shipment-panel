import type { NetworkStatus } from "./network-provider";

export interface ConnectionStatusIndicatorLabels {
  live: string;
  lastOnline: (date: string) => string;
  offline: string;
  online: string;
  readOnly: string;
  reconnecting: string;
  refreshing: string;
  synchronizing: string;
  connectionLost: string;
}

interface ConnectionStatusIndicatorProps {
  labels: ConnectionStatusIndicatorLabels;
  lastOnlineLabel?: string;
  status: Pick<
    NetworkStatus,
    "connectionType" | "isOffline" | "isOnline" | "isReconnecting"
  > & {
    isSynchronizing?: boolean;
    lastOnlineAt?: Date;
  };
}

export function ConnectionStatusIndicator({
  labels,
  lastOnlineLabel,
  status,
}: ConnectionStatusIndicatorProps) {
  const label = status.isOffline
    ? labels.offline
    : status.isReconnecting
      ? labels.reconnecting
      : status.isSynchronizing
        ? labels.synchronizing
        : status.isOnline
          ? labels.online
          : labels.connectionLost;
  const description = status.isOffline
    ? labels.readOnly
    : status.isReconnecting || status.isSynchronizing
      ? labels.refreshing
      : lastOnlineLabel ??
        (status.lastOnlineAt
          ? labels.lastOnline(status.lastOnlineAt.toLocaleString())
          : labels.live);
  const tone = status.isOffline
    ? "border-[#efd79a] bg-[#fff8e8] text-[#6f4e00]"
    : status.isReconnecting || status.isSynchronizing
      ? "border-[#b8c2cf] bg-[#eef2f6] text-[#3f4b5a]"
      : "border-[#b7dec6] bg-[#f2fbf5] text-[#17643a]";
  const dot = status.isOffline
    ? "bg-[#b7791f]"
    : status.isReconnecting || status.isSynchronizing
      ? "bg-[#476887]"
      : "bg-[#198754]";

  return (
    <div
      aria-label={`${label}. ${description}`}
      aria-live="polite"
      className={`flex max-w-full flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm ${tone}`}
      role="status"
    >
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      <span className="font-medium">{label}</span>
      <span className="text-xs opacity-90">{description}</span>
      {status.connectionType ? (
        <span className="rounded border border-current px-1.5 py-0.5 text-xs uppercase">
          {status.connectionType}
        </span>
      ) : null}
    </div>
  );
}
