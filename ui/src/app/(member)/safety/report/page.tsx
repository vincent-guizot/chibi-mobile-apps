"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { LABELS, ReportReason } from "@/contracts";
import { useBlockActions, useReport } from "@/hooks/use-profile";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/http";

function ReportForm() {
  const params = useSearchParams();
  const userId = params.get("userId");
  const messageId = params.get("messageId");
  const name = params.get("name") ?? "member ini";
  const report = useReport();
  const { block } = useBlockActions();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [description, setDescription] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!userId) {
    return (
      <EmptyState
        title="Pilih member yang ingin dilaporkan"
        description="Buka profil member atau pesan di chat, lalu ketuk tombol Laporkan."
        action={{ label: "Kembali", href: "/safety" }}
      />
    );
  }

  if (done) {
    return (
      <div className="flex flex-col items-center text-center gap-3 py-10">
        <CheckCircle2 className="w-12 h-12 text-emerald-500" />
        <h2 className="text-sm font-extrabold text-[#0B1A7C]">Laporan terkirim</h2>
        <p className="text-xs text-[#5B6485] max-w-xs">Tim moderasi akan meninjau laporanmu. Terima kasih sudah menjaga komunitas tetap aman.</p>
        <Link href="/home" className="text-xs font-bold text-[#0B63F6]">
          Kembali ke beranda
        </Link>
      </div>
    );
  }

  const submit = async () => {
    if (!reason) return setError("Pilih alasan laporan");
    setError(null);
    try {
      await report.mutateAsync({
        targetType: messageId ? "MESSAGE" : "USER",
        targetUserId: userId,
        targetMessageId: messageId ?? undefined,
        reason,
        description,
      });
      if (alsoBlock) await block.mutateAsync(userId);
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-[#5B6485]">
        Melaporkan <b className="text-[#0B1A7C]">{name}</b>
        {messageId ? " (pesan tertentu)" : ""}. Identitasmu tidak diberitahukan ke member yang dilaporkan.
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="bg-white rounded-2xl border border-[#E6ECF8] divide-y divide-slate-100">
        {Object.values(ReportReason).map((r) => (
          <label key={r} className="flex items-center gap-3 px-4 py-3 cursor-pointer">
            <input type="radio" name="reason" className="accent-[#0B63F6]" checked={reason === r} onChange={() => setReason(r)} />
            <span className="text-xs font-bold text-[#2E3A63]">{LABELS.reportReason[r]}</span>
          </label>
        ))}
      </div>
      <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ceritakan apa yang terjadi (opsional)" maxLength={1000} />
      <label className="flex items-center gap-2 text-xs text-[#2E3A63]">
        <input type="checkbox" className="accent-[#0B63F6]" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
        Blokir juga {name}
      </label>
      <Button size="lg" variant="destructive" className="w-full" onClick={submit} disabled={report.isPending}>
        {report.isPending ? "Mengirim..." : "Kirim laporan"}
      </Button>
    </div>
  );
}

export default function ReportPage() {
  return (
    <div className="pb-6">
      <PageHeader title="Laporkan" back />
      <div className="px-4 py-4">
        <Suspense>
          <ReportForm />
        </Suspense>
      </div>
    </div>
  );
}
