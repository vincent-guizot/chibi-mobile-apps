"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Permission } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminStats } from "@/hooks/use-admin";
import { AdminPage, Panel, QueryState, StatCard } from "@/components/admin/ui";
import { rupiah } from "@/lib/format";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { can, me } = useAccess();
  const allowed = can(Permission.STATS_VIEW);
  const { data, isLoading, error, refetch } = useAdminStats(allowed);

  // Matchmaker tidak punya dashboard; arahkan ke halaman kerjanya.
  useEffect(() => {
    if (me && !allowed) router.replace(me.homePath === "/admin" ? "/admin/matchmaking" : me.homePath);
  }, [me, allowed, router]);
  if (!allowed) return null;

  return (
    <AdminPage title="Dashboard" description="Ringkasan kondisi Chibi hari ini. Angka diperbarui setiap menit.">
      <QueryState isLoading={isLoading} error={error} refetch={refetch} />
      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard
              label="Perlu verifikasi"
              value={data.payments.pendingProofs}
              hint="bukti transfer"
              tone={data.payments.pendingProofs ? "amber" : "green"}
              href="/admin/payments"
            />
            <StatCard label="Pendapatan bulan ini" value={rupiah(data.payments.revenueThisMonth)} href="/admin/orders?status=PAID" tone="green" hint="order lunas" />
            <StatCard label="Refund siap diproses" value={data.refunds.ready} tone={data.refunds.ready ? "amber" : "gray"} hint="refund" href="/admin/refunds?status=READY" />
            <StatCard label="Laporan terbuka" value={data.reports.open} tone={data.reports.open ? "red" : "gray"} hint="moderasi" href="/admin/reports" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard label="Total user" value={data.users.total.toLocaleString("id-ID")} hint={`+${data.users.newLast7Days} minggu ini`} href="/admin/users" />
            <StatCard label="Premium aktif" value={data.premium.active} hint={`${data.premium.grace} masa tenggang`} tone="amber" href="/admin/users?premium=yes" />
            <StatCard label="Event mendatang" value={data.events.upcoming} href="/admin/events?status=PUBLISHED" />
            <StatCard
              label="Matchmaking aktif"
              value={data.matchmaking.active}
              hint={`${data.matchmaking.unassigned} belum ada matchmaker`}
              tone={data.matchmaking.unassigned ? "pink" : "gray"}
              href="/admin/matchmaking"
            />
          </div>
          <Panel title="Alur kerja harian">
            <ol className="text-xs text-[#2E3A63] space-y-1.5 list-decimal pl-4">
              <li>Cek <b>Verifikasi pembayaran</b>: cocokkan nominal (termasuk kode unik) dengan mutasi rekening, lalu setujui atau tolak.</li>
              <li>Proses <b>Refund</b> berstatus “Siap”: transfer ke rekening member, unggah bukti, tandai selesai.</li>
              <li>Tinjau <b>Laporan</b> terbuka dan ambil tindakan bila perlu.</li>
              <li>Semua aksi tercatat di <b>Audit log</b> beserta siapa, kapan, dan dari IP mana.</li>
            </ol>
          </Panel>
        </>
      )}
    </AdminPage>
  );
}
