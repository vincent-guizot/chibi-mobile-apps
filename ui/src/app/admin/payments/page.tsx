"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { LABELS, PaymentProofStatus, Permission, type AdminProofRow } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminProofs, useApproveProof, useRejectProof } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, Guard, KV, Modal, Pager, QueryState, StatusPill } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Notice } from "@/components/layout/states";
import { compactDateTime, rupiah } from "@/lib/format";
import { errorMessage } from "@/lib/http";

function ProofCard({ row, onOpen }: { row: AdminProofRow; onOpen: () => void }) {
  const { proof, order, user } = row;
  const match = proof.transferredAmount === order.totalAmount;
  return (
    <button onClick={onOpen} className="text-left bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2 hover:border-[#0B63F6]/40 hover:shadow-sm transition-all">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono font-bold text-[#0B63F6]">{order.invoiceNo}</span>
        <StatusPill status={proof.status} label={LABELS.proofStatus[proof.status]} />
      </div>
      <p className="text-sm font-extrabold text-[#0B1A7C]">{order.itemName}</p>
      <p className="text-[11px] text-[#5B6485]">
        {user.displayName} · {user.email}
      </p>
      <div className="flex items-baseline justify-between pt-1">
        <span className="text-base font-extrabold text-[#0B1A7C]">{rupiah(proof.transferredAmount)}</span>
        <span className={`text-[10px] font-bold ${match ? "text-emerald-600" : "text-red-600"}`}>{match ? "Nominal cocok" : `Tagihan ${rupiah(order.totalAmount)}`}</span>
      </div>
      <p className="text-[10px] text-[#8A93B5]">Diunggah {compactDateTime(proof.createdAt)}</p>
    </button>
  );
}

function Review({ row, onClose }: { row: AdminProofRow; onClose: () => void }) {
  const approve = useApproveProof();
  const reject = useRejectProof();
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { proof, order, user } = row;
  const pending = proof.status === "PENDING";
  const isPdf = proof.proofUrl.includes(".pdf");

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Modal open onClose={onClose} title={`Bukti transfer · ${order.invoiceNo}`} wide>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-slate-50 border border-[#E6ECF8] overflow-hidden min-h-64 flex items-center justify-center">
          {isPdf ? (
            <a href={proof.proofUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-[#0B63F6] flex items-center gap-1">
              Buka PDF <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <a href={proof.proofUrl} target="_blank" rel="noreferrer" title="Buka ukuran penuh">
              <img src={proof.proofUrl} alt="Bukti transfer" className="max-h-[60dvh] object-contain" />
            </a>
          )}
        </div>
        <div className="space-y-3">
          <div className="divide-y divide-slate-100">
            <KV label="Member">
              <Link href={`/admin/users/${user.id}`} className="text-[#0B63F6] font-bold">
                {user.displayName}
              </Link>
            </KV>
            <KV label="Item">{order.itemName}</KV>
            <KV label="Tagihan (dgn kode unik)">
              <b>{rupiah(order.totalAmount)}</b> <span className="text-[#8A93B5]">(kode {order.uniqueCode})</span>
            </KV>
            <KV label="Nominal ditransfer">
              <b className={proof.transferredAmount === order.totalAmount ? "text-emerald-700" : "text-red-600"}>{rupiah(proof.transferredAmount)}</b>
            </KV>
            <KV label="Bank pengirim">{proof.senderBank}</KV>
            <KV label="Nama pengirim">{proof.senderName}</KV>
            <KV label="Waktu transfer">{compactDateTime(proof.transferredAt)}</KV>
            <KV label="Status order">{LABELS.orderStatus[order.status]}</KV>
            {proof.rejectReason && <KV label="Alasan ditolak">{proof.rejectReason}</KV>}
            {proof.reviewedAt && <KV label="Ditinjau">{compactDateTime(proof.reviewedAt)}</KV>}
          </div>
          <Notice tone="info">Cocokkan nominal dan nama pengirim dengan mutasi rekening sebelum menyetujui. Tautan bukti berlaku 10 menit dan aksesnya tercatat.</Notice>
          {error && <Notice tone="error">{error}</Notice>}
          {pending &&
            (rejecting ? (
              <div className="space-y-2">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan penolakan (dikirim ke member)" maxLength={300} />
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setRejecting(false)}>
                    Batal
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1"
                    disabled={reason.trim().length < 5 || reject.isPending}
                    onClick={() => run(() => reject.mutateAsync({ proofId: proof.id, reason }))}
                  >
                    Tolak bukti
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setRejecting(true)}>
                  Tolak
                </Button>
                <Button className="flex-1" disabled={approve.isPending} onClick={() => run(() => approve.mutateAsync(proof.id))}>
                  {approve.isPending ? "Memproses..." : "Setujui & aktifkan"}
                </Button>
              </div>
            ))}
        </div>
      </div>
    </Modal>
  );
}

export default function PaymentsPage() {
  const { can } = useAccess();
  const [status, setStatus] = useState<PaymentProofStatus>("PENDING");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminProofRow | null>(null);
  const q = useAdminProofs({ status, page, limit: 24 });

  return (
    <Guard allowed={can(Permission.PAYMENTS_VERIFY)}>
      <AdminPage
        title="Verifikasi pembayaran"
        description="Bukti transfer dari member. Menyetujui bukti langsung menandai invoice lunas dan mengaktifkan layanan."
        actions={
          <FilterSelect
            value={status}
            onChange={(v) => {
              setStatus(v ?? "PENDING");
              setPage(1);
            }}
            options={Object.values(PaymentProofStatus)}
            labels={LABELS.proofStatus}
            all={false}
          />
        }
      >
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {q.data && (
          <>
            {q.data.items.length === 0 ? (
              <Notice tone="success">Tidak ada bukti transfer dengan status ini.</Notice>
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {q.data.items.map((r) => (
                  <ProofCard key={r.proof.id} row={r} onOpen={() => setOpen(r)} />
                ))}
              </div>
            )}
            <Pager meta={q.data.meta} onPage={setPage} />
          </>
        )}
        {open && <Review row={open} onClose={() => setOpen(null)} />}
      </AdminPage>
    </Guard>
  );
}
