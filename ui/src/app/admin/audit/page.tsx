"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { AuditCategory, LABELS, Permission } from "@/contracts";
import { useAccess } from "@/stores/session";
import { downloadAuditCsv, useAuditLogs } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, filterClass, Guard } from "@/components/admin/ui";
import { AuditEntry } from "@/components/admin/AuditEntry";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingBlock, Notice } from "@/components/layout/states";
import { useDebounced } from "@/hooks/use-debounced";
import { fromLocalInput } from "@/lib/format";
import { errorMessage } from "@/lib/http";

export default function AuditPage() {
  const { can } = useAccess();
  const [category, setCategory] = useState<AuditCategory | undefined>();
  const [action, setAction] = useState("");
  const [actorId, setActorId] = useState("");
  const [entityId, setEntityId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const filters = {
    category,
    action: useDebounced(action) || undefined,
    actorId: useDebounced(actorId).length === 8 ? actorId : undefined,
    entityId: useDebounced(entityId) || undefined,
    from: from ? fromLocalInput(`${from}T00:00`) : undefined,
    to: to ? fromLocalInput(`${to}T23:59`) : undefined,
  };
  const q = useAuditLogs({ ...filters, limit: 50 });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Guard allowed={can(Permission.AUDIT_VIEW)}>
      <AdminPage
        title="Audit log"
        description="Catatan permanen siapa melakukan apa: login, pembayaran, ikut event, perubahan oleh admin, dan akses data sensitif. Tidak bisa diubah atau dihapus."
        actions={
          can(Permission.AUDIT_EXPORT) && (
            <Button
              size="sm"
              variant="outline"
              disabled={exporting}
              onClick={async () => {
                setExportError(null);
                setExporting(true);
                try {
                  await downloadAuditCsv(filters);
                } catch (e) {
                  setExportError(errorMessage(e));
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Download className="w-3.5 h-3.5 mr-1" /> {exporting ? "Mengekspor..." : "Ekspor CSV"}
            </Button>
          )
        }
      >
        <div className="flex flex-wrap gap-2">
          <FilterSelect value={category} onChange={setCategory} options={Object.values(AuditCategory)} labels={LABELS.auditCategory} all="Semua kategori" />
          <input className={`${filterClass} w-44`} placeholder="Aksi, mis. auth.login" value={action} onChange={(e) => setAction(e.target.value)} />
          <input className={`${filterClass} w-36 font-mono`} placeholder="ID pelaku" maxLength={8} value={actorId} onChange={(e) => setActorId(e.target.value.trim())} />
          <input className={`${filterClass} w-40`} placeholder="ID entitas / invoice" value={entityId} onChange={(e) => setEntityId(e.target.value.trim())} />
          <input type="date" className={filterClass} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" />
          <input type="date" className={filterClass} value={to} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" />
        </div>
        {exportError && <Notice tone="error">{exportError}</Notice>}
        <section className="bg-white rounded-2xl border border-[#E6ECF8]">
          {q.isLoading ? (
            <LoadingBlock />
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : items.length === 0 ? (
            <p className="text-center text-xs text-[#8A93B5] py-10">Tidak ada catatan untuk filter ini.</p>
          ) : (
            <div className="divide-y divide-[#EEF2FA]">
              {items.map((l) => (
                <AuditEntry key={l.id} log={l} />
              ))}
            </div>
          )}
          {q.hasNextPage && (
            <div className="p-3 border-t border-[#E6ECF8] text-center">
              <Button size="sm" variant="outline" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage}>
                {q.isFetchingNextPage ? "Memuat..." : "Muat lebih banyak"}
              </Button>
            </div>
          )}
        </section>
      </AdminPage>
    </Guard>
  );
}
