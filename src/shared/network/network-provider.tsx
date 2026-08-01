"use client";

import { onlineManager, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ShipmentQueryKeys } from "@/src/features/shipments/api";

type ConnectionNavigator = Navigator & {
  connection?: {
    effectiveType?: string;
    type?: string;
    addEventListener?: (type: "change", listener: () => void) => void;
    removeEventListener?: (type: "change", listener: () => void) => void;
  };
};

export interface NetworkStatus {
  connectionType: string | undefined;
  isOffline: boolean;
  isOnline: boolean;
  isReconnecting: boolean;
  lastOnlineAt: Date | undefined;
}

const NetworkStatusContext = createContext<NetworkStatus | undefined>(undefined);

export function NetworkStatusProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [isOnline, setIsOnline] = useState(() =>
    typeof window === "undefined" ? true : navigator.onLine,
  );
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [lastOnlineAt, setLastOnlineAt] = useState<Date | undefined>(undefined);
  const [connectionType, setConnectionType] = useState<string | undefined>(
    undefined,
  );

  const readConnectionType = useCallback(() => {
    const connection = (navigator as ConnectionNavigator).connection;

    return connection?.effectiveType ?? connection?.type;
  }, []);

  useEffect(() => {
    onlineManager.setOnline(navigator.onLine);
    const initialSnapshotTimeoutId = window.setTimeout(() => {
      setConnectionType(readConnectionType());
      if (navigator.onLine) {
        setLastOnlineAt(new Date());
      }
    }, 0);

    const handleOnline = () => {
      setIsOnline(true);
      setIsReconnecting(true);
      onlineManager.setOnline(true);

      void queryClient
        .refetchQueries({
          queryKey: ShipmentQueryKeys.all,
          type: "active",
        })
        .finally(() => {
          setLastOnlineAt(new Date());
          setIsReconnecting(false);
        });
    };

    const handleOffline = () => {
      setIsOnline(false);
      setIsReconnecting(false);
      onlineManager.setOnline(false);
    };

    const handleConnectionChange = () => {
      setConnectionType(readConnectionType());
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    (navigator as ConnectionNavigator).connection?.addEventListener?.(
      "change",
      handleConnectionChange,
    );

    return () => {
      window.clearTimeout(initialSnapshotTimeoutId);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      (navigator as ConnectionNavigator).connection?.removeEventListener?.(
        "change",
        handleConnectionChange,
      );
    };
  }, [queryClient, readConnectionType]);

  const status = useMemo<NetworkStatus>(
    () => ({
      connectionType,
      isOffline: !isOnline,
      isOnline,
      isReconnecting,
      lastOnlineAt,
    }),
    [connectionType, isOnline, isReconnecting, lastOnlineAt],
  );

  return (
    <NetworkStatusContext.Provider value={status}>
      {children}
    </NetworkStatusContext.Provider>
  );
}

export function useNetworkStatus(): NetworkStatus {
  const status = useContext(NetworkStatusContext);

  if (!status) {
    throw new Error("useNetworkStatus must be used within NetworkStatusProvider");
  }

  return status;
}
