"use client";

import { useDateTimeFormatter, useTranslations } from "@/src/i18n";
import { ConnectionStatusIndicator } from "./connection-status-indicator";
import { useNetworkStatus } from "./network-provider";

export function NetworkStatusIndicator() {
  const t = useTranslations();
  const status = useNetworkStatus();
  const dateTimeFormatter = useDateTimeFormatter({
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <ConnectionStatusIndicator
      labels={{
        connectionLost: t("network.offline"),
        lastOnline: (date) => t("network.lastOnline", { date }),
        live: t("network.live"),
        offline: t("network.offline"),
        online: t("network.online"),
        readOnly: t("network.readOnly"),
        reconnecting: t("network.reconnecting"),
        refreshing: t("network.refreshing"),
        synchronizing: t("network.refreshing"),
      }}
      lastOnlineLabel={
        status.lastOnlineAt
          ? t("network.lastOnline", {
              date: dateTimeFormatter.format(status.lastOnlineAt),
            })
          : undefined
      }
      status={status}
    />
  );
}
