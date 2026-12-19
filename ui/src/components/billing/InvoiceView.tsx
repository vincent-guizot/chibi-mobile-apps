"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Clock, Copy, FileImage, Hourglass, Upload, XCircle } from "lucide-react";
import { LABELS, SubmitProofInput, type OrderStatus, type OrderView } from "@/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { compactDateTime, countdown, fromLocalInput, rupiah, toLocalInput } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import { uploadMedia } from "@/lib/upload";
import { useCancelOrder, useSubmitProof } from "@/hooks/use-billing";

const STATUS_STYLE: Record<OrderStatus, string> = {
  AWAITING_PAYMENT: "bg-amber-50 text-amber-800 border-amber-200",
  AWAITING_VERIFICATION: "bg-blue-50 text-[#0B63F6] border-blue-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  EXPIRED: "bg-slate-100 text-slate-600 border-slate-200",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200",
  REFUNDED: "bg-purple-50 text-purple-700 border-purple-200",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_STYLE[status]}`}>{LABELS.orderStatus[status]}</span>;
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="px-2 py-1 rounded-full bg-[#E3EEFF] text-[#0B63F6] text-[10px] font-bold flex items-center gap-1"
      aria-label={`Salin ${label}`}
    >
      <Copy className="w-3 h-3" /> {done ? "Disalin" : "Salin"}
    </button>
  );
}

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

const ProofForm = SubmitProofInput.omit({ proofMediaId: true, transferredAt: true }).extend({
  transferredAtLocal: z.string().min(1, "Isi waktu transfer"),
});
type ProofFormValues = z.input<typeof ProofForm>;

/** Layar invoice transfer manual: nominal unik, rekening tujuan, upload bukti. */
export function InvoiceView({ order }: { order: OrderView }) {
  const now = useNow();
  const submit = useSubmitProof(order.id);
  const cancel = useCancelOrder();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const form = useForm<ProofFormValues>({
    resolver: zodResolver(ProofForm),
    defaultValues: {
      senderBank: "",
      senderName: "",
      transferredAmount: order.totalAmount,
      transferredAtLocal: toLocalInput(new Date().toISOString()),
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    if (!file) return setError("Pilih foto bukti transfer terlebih dahulu");
    try {
      setUploading(true);
      const media = await uploadMedia(file, "PAYMENT_PROOF");
      await submit.mutateAsync({
        senderBank: values.senderBank,
        senderName: values.senderName,
        transferredAmount: Number(values.transferredAmount),
        transferredAt: fromLocalInput(values.transferredAtLocal),
        proofMediaId: media.id,
      });
      setFile(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  });

  const amountStr = String(order.totalAmount);
  const base = rupiah(order.baseAmount);
  const lastRejected = order.proofs.find((p) => p.status === "REJECTED");

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold text-[#8A93B5] uppercase tracking-wider">Invoice</span>
            <h2 className="text-sm font-extrabold text-[#0B1A7C]">{order.invoiceNo}</h2>
            <p className="text-[11px] text-[#5B6485]">{order.itemName}</p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#0B63F6] to-indigo-600 text-white p-4 space-y-1">
          <span className="text-[11px] text-blue-100">Transfer tepat sejumlah</span>
          <div className="flex items-center justify-between gap-2">
            <span className="text-2xl font-extrabold tracking-tight">
              {rupiah(order.totalAmount).slice(0, -3)}
              <span className="bg-amber-300 text-amber-950 rounded px-0.5">{rupiah(order.totalAmount).slice(-3)}</span>
            </span>
            <CopyButton value={amountStr} label="nominal" />
          </div>
          <p className="text-[10px] text-blue-100 leading-relaxed">
            {base} + kode unik {order.uniqueCode}. Tiga digit terakhir membantu admin mencocokkan transfer Anda.
          </p>
        </div>

        {order.status === "AWAITING_PAYMENT" && (
          <div className="flex items-center gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            <Clock className="w-3.5 h-3.5" />
            <span>
              Bayar sebelum <b>{compactDateTime(order.expiresAt)}</b> ({countdown(order.expiresAt, now)} lagi)
            </span>
          </div>
        )}
      </div>

      {(order.status === "AWAITING_PAYMENT" || order.status === "AWAITING_VERIFICATION") && (
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2.5">
          <h3 className="text-xs font-bold text-[#0B1A7C]">Rekening tujuan</h3>
          {order.banks.map((b) => (
            <div key={b.accountNumber} className="flex items-center justify-between rounded-xl border border-[#E6ECF8] px-3 py-2.5">
              <div>
                <span className="text-[11px] font-extrabold text-[#0B1A7C]">{b.bankName}</span>
                <p className="text-sm font-bold text-[#2E3A63] tracking-wider">{b.accountNumber}</p>
                <p className="text-[10px] text-[#5B6485]">a.n. {b.accountHolder}</p>
              </div>
              <CopyButton value={b.accountNumber} label={`rekening ${b.bankName}`} />
            </div>
          ))}
        </div>
      )}

      {order.status === "AWAITING_VERIFICATION" && (
        <Notice tone="info">
          <b>Bukti transfer sedang diverifikasi admin.</b> Biasanya selesai dalam beberapa jam kerja. Anda akan mendapat
          notifikasi begitu disetujui.
        </Notice>
      )}
      {order.status === "PAID" && (
        <Notice tone="success">
          Pembayaran diterima pada {compactDateTime(order.paidAt!)} WIB. Terima kasih!
        </Notice>
      )}
      {order.status === "EXPIRED" && <Notice tone="warning">Invoice ini sudah kedaluwarsa. Silakan buat pesanan baru.</Notice>}

      {order.status === "AWAITING_PAYMENT" && (
        <form onSubmit={onSubmit} className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
          <h3 className="text-xs font-bold text-[#0B1A7C]">Sudah transfer? Unggah bukti</h3>
          {lastRejected && (
            <Notice tone="error">
              Bukti sebelumnya ditolak: <b>{lastRejected.rejectReason}</b>. Silakan unggah ulang.
            </Notice>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <label className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#C9D6F2] bg-[#F7F9FF] py-5 cursor-pointer hover:border-[#0B63F6]">
            {file ? <FileImage className="w-6 h-6 text-[#0B63F6]" /> : <Upload className="w-6 h-6 text-[#8A93B5]" />}
            <span className="text-[11px] font-bold text-[#2E3A63]">{file ? file.name : "Pilih foto / screenshot bukti transfer"}</span>
            <span className="text-[10px] text-[#8A93B5]">JPG, PNG, WEBP atau PDF, maks. 5 MB</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <div className="grid grid-cols-1 min-[375px]:grid-cols-2 gap-2.5">
            <Field label="Bank pengirim" error={form.formState.errors.senderBank?.message}>
              <Input placeholder="BCA" {...form.register("senderBank")} />
            </Field>
            <Field label="Nama pengirim" error={form.formState.errors.senderName?.message}>
              <Input placeholder="Sesuai rekening" {...form.register("senderName")} />
            </Field>
            <Field label="Nominal ditransfer" error={form.formState.errors.transferredAmount?.message}>
              <Input type="number" inputMode="numeric" {...form.register("transferredAmount")} />
            </Field>
            <Field className="col-span-full" label="Waktu transfer (WIB)" error={form.formState.errors.transferredAtLocal?.message}>
              <Input type="datetime-local" {...form.register("transferredAtLocal")} />
            </Field>
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={uploading || submit.isPending}>
            {uploading || submit.isPending ? "Mengirim..." : "Kirim bukti transfer"}
          </Button>
          <button
            type="button"
            onClick={() => cancel.mutate(order.id)}
            className="w-full text-[11px] font-bold text-red-600 hover:underline"
            disabled={cancel.isPending}
          >
            Batalkan invoice
          </button>
        </form>
      )}

      {order.proofs.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2">
          <h3 className="text-xs font-bold text-[#0B1A7C]">Riwayat bukti transfer</h3>
          {order.proofs.map((p) => (
            <div key={p.id} className="flex items-center gap-3 py-2 border-t border-slate-100 first:border-0">
              {p.status === "APPROVED" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : p.status === "REJECTED" ? (
                <XCircle className="w-4 h-4 text-red-500" />
              ) : (
                <Hourglass className="w-4 h-4 text-[#0B63F6]" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-[#2E3A63]">
                  {rupiah(p.transferredAmount)} dari {p.senderBank} a.n. {p.senderName}
                </p>
                <p className="text-[10px] text-[#8A93B5]">
                  {LABELS.proofStatus[p.status]} · dikirim {compactDateTime(p.createdAt)}
                  {p.rejectReason ? ` · ${p.rejectReason}` : ""}
                </p>
              </div>
              <a href={p.proofUrl} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-[#0B63F6]">
                Lihat
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
