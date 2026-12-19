"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarHeart, MapPin, MessageCircle, Star } from "lucide-react";
import { LABELS, type IntroductionView } from "@/contracts";
import { useIntroFeedback, useMyMatchmaking } from "@/hooks/use-matchmaking";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, LoadingBlock, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/user-avatar";
import { dateTimeLabel } from "@/lib/format";
import { errorMessage } from "@/lib/http";

function Feedback({ intro }: { intro: IntroductionView }) {
  const send = useIntroFeedback();
  const [rating, setRating] = useState(0);
  const [cont, setCont] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2 pt-2 border-t border-slate-100">
      <p className="text-xs font-bold text-[#0B1A7C]">Bagaimana pertemuannya?</p>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setRating(n)} aria-label={`${n} bintang`}>
            <Star className={`w-6 h-6 ${n <= rating ? "text-amber-400 fill-amber-400" : "text-slate-300"}`} />
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            onClick={() => setCont(v)}
            className={`flex-1 py-2 rounded-full text-[11px] font-bold border ${cont === v ? "bg-pink-500 text-white border-pink-500" : "bg-white border-[#E6ECF8]"}`}
          >
            {v ? "Ingin lanjut" : "Cukup sampai di sini"}
          </button>
        ))}
      </div>
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Catatan untuk matchmaker (tidak dilihat pasangan)" />
      <Button
        className="w-full"
        disabled={!rating || cont === null || send.isPending}
        onClick={async () => {
          try {
            await send.mutateAsync({ id: intro.id, input: { rating, wantsToContinue: cont!, comment } });
          } catch (e) {
            setError(errorMessage(e));
          }
        }}
      >
        Kirim feedback
      </Button>
    </div>
  );
}

export default function ScheduledPage() {
  const { data, isLoading } = useMyMatchmaking();
  if (isLoading) return <LoadingBlock />;
  const intros = data?.introductions ?? [];
  return (
    <div className="pb-6">
      <PageHeader title="Perkenalan" back="/matchmaking" />
      <div className="px-4 py-4 space-y-3">
        {intros.length === 0 ? (
          <EmptyState icon={CalendarHeart} title="Belum ada perkenalan" description="Perkenalan dibuat setelah kamu dan kandidat sama-sama setuju." />
        ) : (
          intros.map((i) => (
            <div key={i.id} className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <UserAvatar src={i.partner.avatarUrl} name={i.partner.displayName} size="lg" />
                <div className="flex-1">
                  <p className="text-sm font-extrabold text-[#0B1A7C]">{i.partner.displayName}</p>
                  <p className="text-[11px] text-[#5B6485]">{[i.partner.age && `${i.partner.age} th`, i.partner.city].filter(Boolean).join(" · ")}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-50 text-pink-700">{LABELS.introductionStatus[i.status]}</span>
              </div>
              {i.scheduledAt ? (
                <div className="rounded-xl bg-pink-50 p-3 text-[11px] text-[#2E3A63] space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <CalendarHeart className="w-3.5 h-3.5 text-pink-500" /> {dateTimeLabel(i.scheduledAt)}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-pink-500" /> {i.venueName}, {i.address}
                  </p>
                  {i.notes && <p className="text-[#5B6485]">{i.notes}</p>}
                </div>
              ) : (
                <p className="text-[11px] text-[#5B6485]">Matchmaker sedang mengatur jadwal pertemuan.</p>
              )}
              {i.conversationId && (
                <Link href={`/chat/${i.conversationId}`} className="flex items-center justify-center gap-1.5 h-9 rounded-full border border-[#E6ECF8] text-[11px] font-bold text-[#0B63F6]">
                  <MessageCircle className="w-3.5 h-3.5" /> Buka chat perkenalan
                </Link>
              )}
              {(i.status === "SCHEDULED" || i.status === "ONGOING" || i.status === "COMPLETED") &&
                (i.myFeedbackSubmitted ? <p className="text-[11px] text-emerald-700 font-bold">Terima kasih atas feedback-mu.</p> : <Feedback intro={i} />)}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
