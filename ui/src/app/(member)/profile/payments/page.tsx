"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, CreditCard, RotateCcw } from "lucide-react";
import { LABELS, RefundAccountInput, type RefundView } from "@/contracts";
import { useMyOrders, useMyRefunds, useSetRefundAccount } from "@/hooks/use-billing";
import { OrderStatusBadge } from "@/components/billing/InvoiceView";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { EmptyState, LoadingBlock, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { compactDateTime, rupiah } from "@/lib/format";
import { errorMessage } from "@/lib/http";

function RefundCard({ r }: { r: RefundView }) {
  const setAccount = useSetRefundAccount();
  const [v, setV] = useState({ destinationBank: "", destinationAccount: "", destinationName: "" });
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    const parsed = RefundAccountInput.safeParse(v);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    try {
      await setAccount.mutateAsync({ id: r.id, input: parsed.data });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E6ECF8] p-3.5 space-y-2">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-bold text-[#0B1A7C]">{r.refundNo}</p>
          <p className="text-[11px] text-[#5B6485]">
            {r.itemName} · {r.invoiceNo}
          </p>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
          {LABELS.refundStatus[r.status]}
        </span>
      </div>
      <p className="text-sm font-extrabold text-[#0B1A7C]">{rupiah(r.amount)}</p>
      {r.status === "AWAITING_ACCOUNT" ? (
        <div className="space-y-2">
          <Notice tone="info">Event dibatalkan penyelenggara. Isi rekening tujuan agar dana bisa dikembalikan.</Notice>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Bank">
              <Input value={v.destinationBank} onChange={(e) => setV({ ...v, destinationBank: e.target.value })} placeholder="BCA" />
            </Field>
            <Field label="No. rekening">
              <Input inputMode="numeric" value={v.destinationAccount} onChange={(e) => setV({ ...v, destinationAccount: e.target.value })} />
            </Field>
          </div>
          <Field label="Atas nama">
            <Input value={v.destinationName} onChange={(e) => setV({ ...v, destinationName: e.target.value })} />
          </Field>
          <Button className="w-full" onClick={submit} disabled={setAccount.isPending}>
            Simpan rekening
          </Button>
        </div>
      ) : (
        <p className="text-[11px] text-[#5B6485]">
          Ke {r.destinationBank} {r.destinationAccountMasked} a.n. {r.destinationName}
          {r.processedAt ? ` · ditransfer ${compactDateTime(r.processedAt)}` : " · menunggu diproses admin"}
          {r.proofUrl && (
            <a href={r.proofUrl} target="_blank" rel="noreferrer" className="ml-1 font-bold text-[#0B63F6]">
              Bukti
            </a>
          )}
        </p>
      )}
    </div>
  );
}

export default function PaymentsPage() {
  const orders = useMyOrders();
  const refunds = useMyRefunds();
  return (
    <div className="pb-6">
      <PageHeader title="Invoice & pembayaran" back="/profile" />
      <div className="px-4 py-4 space-y-5">
        {(refunds.data?.length ?? 0) > 0 && (
          <Section title="Refund">
            <div className="space-y-2.5">
              {refunds.data!.map((r) => (
                <RefundCard key={r.id} r={r} />
              ))}
            </div>
          </Section>
        )}
        <Section title="Invoice">
          {orders.isLoading ? (
            <LoadingBlock />
          ) : orders.data?.length ? (
            <div className="bg-white rounded-2xl border border-[#E6ECF8] divide-y divide-slate-100">
              {orders.data.map((o) => (
                <Link key={o.id} href={`/orders/${o.id}`} className="flex items-center gap-3 px-3.5 py-3">
                  <CreditCard className="w-4 h-4 text-[#0B63F6] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#0B1A7C] truncate">{o.itemName}</p>
                    <p className="text-[10px] text-[#8A93B5]">
                      {o.invoiceNo} · {compactDateTime(o.createdAt)}
                    </p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="text-[11px] font-extrabold text-[#0B1A7C]">{rupiah(o.totalAmount)}</p>
                    <OrderStatusBadge status={o.status} />
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={RotateCcw} title="Belum ada transaksi" />
          )}
        </Section>
      </div>
    </div>
  );
}
