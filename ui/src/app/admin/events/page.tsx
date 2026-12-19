"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Crown, Plus } from "lucide-react";
import { EventStatus, LABELS, Permission } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminEvents } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, filterClass, Guard, Pager, QueryState, StatusPill, Table, td } from "@/components/admin/ui";
import { useDebounced } from "@/hooks/use-debounced";
import { compactDateTime, priceLabel } from "@/lib/format";

export default function AdminEventsPage() {
  const router = useRouter();
  const { can } = useAccess();
  const params = useSearchParams();
  const [status, setStatus] = useState<EventStatus | undefined>((params.get("status") as EventStatus) || undefined);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const qText = useDebounced(search);
  const q = useAdminEvents({ status, q: qText || undefined, page });

  return (
    <Guard allowed={can(Permission.EVENTS_MANAGE)}>
      <AdminPage
        title="Event"
        description="Event dibuat admin. Draft belum terlihat member sampai dipublikasikan."
        actions={
          <Link href="/admin/events/new" className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#0B63F6] text-white text-xs font-bold">
            <Plus className="w-4 h-4" /> Event baru
          </Link>
        }
      >
        <div className="flex flex-wrap gap-2">
          <input className={`${filterClass} w-64`} placeholder="Cari judul / kota" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
          <FilterSelect value={status} onChange={(v) => (setStatus(v), setPage(1))} options={Object.values(EventStatus)} labels={LABELS.eventStatus} all="Semua status" />
        </div>
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {q.data && (
          <>
            <Table head={["Event", "Jadwal", "Harga", "Peserta", "Waitlist", "Belum bayar", "Hadir", "Status"]} empty={!q.data.items.length}>
              {q.data.items.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => router.push(`/admin/events/${e.id}`)}>
                  <td className={td}>
                    <p className="font-bold text-[#0B1A7C] flex items-center gap-1">
                      {e.title} {e.isPremiumOnly && <Crown className="w-3.5 h-3.5 text-amber-500" />}
                    </p>
                    <p className="text-[10px] text-[#8A93B5]">
                      {e.venueName}, {e.city} · {LABELS.eventCategory[e.category]}
                    </p>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{compactDateTime(e.startsAt)}</td>
                  <td className={`${td} whitespace-nowrap`}>{priceLabel(e.price)}</td>
                  <td className={td}>
                    {e.registeredCount}
                    {e.capacity ? `/${e.capacity}` : ""}
                  </td>
                  <td className={td}>{e.waitlistCount}</td>
                  <td className={td}>{e.pendingPaymentCount}</td>
                  <td className={td}>{e.attendedCount}</td>
                  <td className={td}>
                    <StatusPill status={e.status} label={LABELS.eventStatus[e.status]} />
                  </td>
                </tr>
              ))}
            </Table>
            <Pager meta={q.data.meta} onPage={setPage} />
          </>
        )}
      </AdminPage>
    </Guard>
  );
}
