"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { usePackages, useStartEngagement, useMyMatchmaking } from "@/hooks/use-matchmaking";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingBlock, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { rupiah } from "@/lib/format";
import { errorMessage } from "@/lib/http";

export default function PackagesPage() {
  const router = useRouter();
  const { data, isLoading } = usePackages();
  const mine = useMyMatchmaking();
  const start = useStartEngagement();
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const hasOpen = mine.data?.engagement && !["COMPLETED", "CANCELLED"].includes(mine.data.engagement.status);

  const submit = async () => {
    if (!selected) return;
    setError(null);
    try {
      await start.mutateAsync({ productId: selected, consultationNote: note || undefined });
      router.push("/matchmaking");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title="Paket matchmaking" back="/matchmaking" />
      <div className="px-4 py-4 space-y-3">
        {hasOpen && <Notice tone="info">Kamu sudah punya program yang berjalan. Selesaikan dulu sebelum memilih paket baru.</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        {isLoading ? (
          <LoadingBlock />
        ) : (
          data?.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelected(p.id)}
              disabled={!!hasOpen}
              className={`w-full text-left bg-white rounded-2xl border-2 p-4 space-y-2 transition-all ${selected === p.id ? "border-pink-400 shadow-md" : "border-[#E6ECF8]"}`}
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-extrabold text-[#0B1A7C]">{p.name}</h3>
                <span className="text-base font-extrabold text-pink-600">{rupiah(p.price)}</span>
              </div>
              <p className="text-[11px] text-[#5B6485]">
                {p.description} · {p.durationDays} hari · hingga {p.introQuota} perkenalan
              </p>
              <ul className="space-y-1">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-[11px] text-[#2E3A63]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-px" /> {f}
                  </li>
                ))}
              </ul>
            </button>
          ))
        )}
        {selected && !hasOpen && (
          <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2">
            <h3 className="text-xs font-bold text-[#0B1A7C]">Ceritakan sedikit untuk matchmaker (opsional)</h3>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="Apa yang kamu cari dalam pasangan?" />
            <Button size="lg" className="w-full" onClick={submit} disabled={start.isPending}>
              {start.isPending ? "Mengirim..." : "Minta konsultasi"}
            </Button>
            <p className="text-[10px] text-[#8A93B5] text-center">Pembayaran dilakukan setelah konsultasi, lewat transfer bank.</p>
          </div>
        )}
      </div>
    </div>
  );
}
