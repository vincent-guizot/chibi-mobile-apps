"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError } from "@/lib/http";
import { useSession } from "@/stores/session";
import { RealtimeBridge } from "@/lib/realtime";
import { DemoBanner } from "@/components/demo/DemoBanner";

/** Daftarkan service worker (PWA: bisa di-install + Web Push). */
function ServiceWorker() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === "true" || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);
  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: true,
            retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
          },
          mutations: { retry: false },
        },
      }),
  );

  // Hapus data privat sebelum akun berikutnya membuka halaman yang sama.
  useEffect(() => useSession.subscribe((next, prev) => {
    if (prev.me && prev.me.id !== next.me?.id) queryClient.clear();
  }), [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeBridge />
      <ServiceWorker />
      {children}
      {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && <DemoBanner />}
    </QueryClientProvider>
  );
}
