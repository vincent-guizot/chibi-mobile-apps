"use client";

import { use } from "react";
import Link from "next/link";
import { useOrder } from "@/hooks/use-billing";
import { InvoiceView } from "@/components/billing/InvoiceView";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState, LoadingBlock } from "@/components/layout/states";

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading, error, refetch } = useOrder(id);
  return (
    <div className="pb-6">
      <PageHeader title="Pembayaran" subtitle={data?.invoiceNo} back="/profile/payments" />
      <div className="px-4 py-4 space-y-3">
        {isLoading ? <LoadingBlock /> : error || !data ? <ErrorState error={error} onRetry={() => refetch()} /> : <InvoiceView order={data} />}
        {data?.link.eventId && (
          <Link href={`/events/${data.link.eventId}`} className="block text-center text-[11px] font-bold text-[#0B63F6]">
            Lihat event: {data.link.eventTitle}
          </Link>
        )}
        {data?.link.engagementId && (
          <Link href="/matchmaking" className="block text-center text-[11px] font-bold text-[#0B63F6]">
            Kembali ke Matchmaking
          </Link>
        )}
      </div>
    </div>
  );
}
