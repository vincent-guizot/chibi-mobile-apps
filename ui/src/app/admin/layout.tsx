"use client";

import { Suspense } from "react";
import { Permission } from "@/contracts";
import { AuthGate } from "@/components/auth/AuthGate";
import { AdminShell } from "@/components/admin/AdminShell";
import { LoadingBlock } from "@/components/layout/states";

/** Semua halaman /admin butuh permission admin.access; tiap menu dicek lagi per permission. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate require={Permission.ADMIN_ACCESS}>
      <AdminShell>
        {/* Suspense: halaman admin membaca filter dari query string (useSearchParams). */}
        <Suspense fallback={<LoadingBlock />}>{children}</Suspense>
      </AdminShell>
    </AuthGate>
  );
}
