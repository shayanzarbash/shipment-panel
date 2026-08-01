"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: 10 * 60_000,
            networkMode: "online",
            refetchOnReconnect: true,
            staleTime: 30_000,
            retry: 2,
            retryDelay: (attemptIndex) =>
              Math.min(1_000 * 2 ** attemptIndex, 8_000),
            refetchOnWindowFocus: false,
          },
          mutations: {
            networkMode: "always",
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
