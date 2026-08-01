"use client";

import { QueryProvider } from "./query-provider";
import { AuthProvider } from "@/src/features/auth";
import { ShipmentRealtimeEngine } from "@/src/features/shipments/realtime";
import { LocaleProvider } from "@/src/i18n";
import {
  NetworkStatusProvider,
  ServiceWorkerRegistrar,
} from "@/src/shared/network";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <LocaleProvider>
      <AuthProvider>
        <QueryProvider>
          <NetworkStatusProvider>
            <ServiceWorkerRegistrar />
            <ShipmentRealtimeEngine />
            {children}
          </NetworkStatusProvider>
        </QueryProvider>
      </AuthProvider>
    </LocaleProvider>
  );
}
