"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EngagementStatus, LABELS, Permission } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useEngagements } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, Guard, Pager, QueryState, StatusPill, Table, td } from "@/components/admin/ui";
import { compactDateTime, dateLabel } from "@/lib/format";

export default function AdminMatchmakingPage() {
  const router = useRouter();
  const { can } = useAccess();
  const viewAll = can(Permission.MATCHMAKING_VIEW_ALL);
  const [status, setStatus] = useState<EngagementStatus | undefined>();
  const [page, setPage] = useState(1);
  const q = useEngagements({ status, page });

  return (
    <Guard allowed={viewAll || can(Permission.MATCHMAKING_WORK)}>
      <AdminPage
        title={viewAll ? "Matchmaking" : "Klien saya"}
        description={
          viewAll
            ? "Semua program matchmaking. Tugaskan matchmaker internal ke klien yang sudah konsultasi/bayar."
            : "Klien yang ditugaskan kepadamu. Setiap pembukaan profil klien tercatat di audit log."
        }
        actions={
          <FilterSelect value={status} onChange={(v) => (setStatus(v), setPage(1))} options={Object.values(EngagementStatus)} labels={LABELS.engagementStatus} all="Semua status" />
        }
      >
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {q.data && (
          <>
            <Table head={["Klien", "Paket", "Matchmaker", "Perkenalan", "Berlaku", "Status", "Masuk"]} empty={!q.data.items.length}>
              {q.data.items.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => router.push(`/admin/matchmaking/${e.id}`)}>
                  <td className={td}>
                    <p className="font-bold text-[#0B1A7C]">{e.client.displayName}</p>
                    <p className="text-[10px] text-[#8A93B5]">{e.client.email}</p>
                  </td>
                  <td className={td}>{e.product.name}</td>
                  <td className={td}>{e.matchmaker ? e.matchmaker.displayName : <span className="text-pink-600 font-bold">Belum ditugaskan</span>}</td>
                  <td className={td}>
                    {e.introsUsed}/{e.introQuota}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{e.endsAt ? dateLabel(e.endsAt) : "—"}</td>
                  <td className={td}>
                    <StatusPill status={e.status} label={LABELS.engagementStatus[e.status]} />
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{compactDateTime(e.createdAt)}</td>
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
