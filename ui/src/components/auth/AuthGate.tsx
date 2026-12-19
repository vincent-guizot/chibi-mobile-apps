"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Permission } from "@/contracts";
import { useSession } from "@/stores/session";
import { refreshSession } from "@/lib/http";
import { FullscreenLoader } from "@/components/layout/states";

/**
 * Penjaga halaman di sisi client. Proxy (src/proxy.ts) sudah menolak tamu
 * tanpa cookie sesi; komponen ini menangani sesi yang ternyata tidak valid
 * dan pengecekan permission untuk /admin. Keputusan akhir tetap di API.
 */
export function AuthGate({
  children,
  require,
}: {
  children: React.ReactNode;
  require?: Permission;
}) {
  const { status, me } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "loading") void refreshSession();
    if (status === "guest") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  useEffect(() => {
    if (status === "authenticated" && require && me && !me.permissions.includes(require)) {
      router.replace(me.homePath === pathname ? "/home" : me.homePath);
    }
  }, [status, me, require, router, pathname]);

  if (status !== "authenticated" || !me) return <FullscreenLoader />;
  if (require && !me.permissions.includes(require)) return <FullscreenLoader />;
  return <>{children}</>;
}
