"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Upload } from "lucide-react";
import { LABELS, Permission, RefundStatus, type AdminRefundRow } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminRefunds, useProcessRefund } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, Guard, KV, Modal, Pager, QueryState, StatusPill, Table, td } from "@/components/admin/ui";
import { uploadMedia } from "@/lib/upload";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/layout/states";
import { compactDateTime, rupiah } from "@/lib/format";
import { errorMessage } from "@/lib/http";

const REASON: Record<string, string> = { EVENT_CANCELLED: "Event dibatalkan", ADMIN_DECISION: "Keputusan admin" };

function ProcessRefund({ r, onClose }: { r: AdminRefundRow; onClose: () => void }) {
  const process = useProcessRefund();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const media = await uploadMedia(file, "REFUND_PROOF");
      await process.mutateAsync({ id: r.id, proofMediaId: media.id });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Refund ${r.refundNo}`}>
      <div className="divide-y divide-slate-100">
        <KV label="Member">
          <Link href={`/admin/users/${r.user.id}`} className="text-[#0B63F6] font-bold">
            {r.user.displayName}
          </Link>
        </KV>
        <KV label="Invoice">{r.invoiceNo}</KV>
        <KV label="Item">{r.itemName}</KV>
        <KV label="Alasan">{REASON[r.reason] ?? r.reason}</KV>
        <KV label="Nominal refund">
          <b className="text-base">{rupiah(r.amount)}</b>
        </KV>
        <KV label="Bank tujuan">{r.destinationBank ?? "—"}</KV>
        <KV label="No. rekening">
          <span className="font-mono">{r.destinationAccount ?? "—"}</span>
        </KV>
        <KV label="Atas nama">{r.destinationName ?? "—"}</KV>
        <KV label="Status">
          <StatusPill status={r.status} label={LABELS.refundStatus[r.status]} />
        </KV>
        {r.processedAt && <KV label="Diproses">{compactDateTime(r.processedAt)}</KV>}
      </div>
      {r.proofUrl && (
        <a href={r.proofUrl} target="_blank" rel="noreferrer" className="block text-center text-xs font-bold text-[#0B63F6]">
          Lihat bukti transfer refund
        </a>
      )}
      {r.status === "AWAITING_ACCOUNT" && <Notice tone="warning">Menunggu member mengisi rekening tujuan. Member sudah menerima notifikasi.</Notice>}
      {r.status === "READY" && (
        <div className="space-y-2">
          <Notice tone="info">Transfer {rupiah(r.amount)} ke rekening di atas, lalu unggah bukti transfernya. Member akan menerima notifikasi.</Notice>
          {error && <Notice tone="error">{error}</Notice>}
          <label className="flex items-center justify-center gap-2 h-20 rounded-2xl border-2 border-dashed border-[#C9D6EE] text-xs font-bold text-[#5B6485] cursor-pointer hover:border-[#0B63F6]">
            <Upload className="w-4 h-4" />
            {file ? file.name : "Pilih bukti transfer (JPG/PNG/PDF, maks 5 MB)"}
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <Button className="w-full" disabled={!file || busy} onClick={submit}>
            {busy ? "Memproses..." : "Tandai refund selesai"}
          </Button>
        </div>
      )}
    </Modal>
  );
}

export default function RefundsPage() {
  const { can } = useAccess();
  const params = useSearchParams();
  const [status, setStatus] = useState<RefundStatus | undefined>((params.get("status") as RefundStatus) || undefined);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminRefundRow | null>(null);
  const q = useAdminRefunds({ status, page });

  return (
    <Guard allowed={can(Permission.REFUNDS_PROCESS)}>
      <AdminPage
        title="Refund"
        description="Refund penuh dibuat otomatis saat event berbayar dibatalkan admin. Pembatalan oleh member tidak mendapat refund."
        actions={<FilterSelect value={status} onChange={(v) => (setStatus(v), setPage(1))} options={Object.values(RefundStatus)} labels={LABELS.refundStatus} all="Semua status" />}
      >
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {q.data && (
          <>
            <Table head={["No. refund", "Member", "Item", "Nominal", "Rekening", "Status", "Dibuat"]} empty={!q.data.items.length}>
              {q.data.items.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setOpen(r)}>
                  <td className={`${td} font-mono font-bold text-[#0B63F6]`}>{r.refundNo}</td>
                  <td className={td}>{r.user.displayName}</td>
                  <td className={td}>
                    <p>{r.itemName}</p>
                    <p className="text-[10px] text-[#8A93B5]">{r.invoiceNo}</p>
                  </td>
                  <td className={`${td} font-bold whitespace-nowrap`}>{rupiah(r.amount)}</td>
                  <td className={td}>{r.destinationBank ? `${r.destinationBank} ${r.destinationAccountMasked}` : "—"}</td>
                  <td className={td}>
                    <StatusPill status={r.status} label={LABELS.refundStatus[r.status]} />
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{compactDateTime(r.createdAt)}</td>
                </tr>
              ))}
            </Table>
            <Pager meta={q.data.meta} onPage={setPage} />
          </>
        )}
        {open && <ProcessRefund r={open} onClose={() => setOpen(null)} />}
      </AdminPage>
    </Guard>
  );
}
