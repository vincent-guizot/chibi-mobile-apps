"use client";

import { Briefcase, GraduationCap, Heart, MapPin } from "lucide-react";
import { LABELS } from "@/contracts";
import { useDecideProposal, useMyMatchmaking } from "@/hooks/use-matchmaking";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, LoadingBlock } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { dateLabel } from "@/lib/format";

export default function MatchesPage() {
  const { data, isLoading } = useMyMatchmaking();
  const decide = useDecideProposal();
  if (isLoading) return <LoadingBlock />;
  const proposals = data?.proposals ?? [];

  return (
    <div className="pb-6">
      <PageHeader title="Rekomendasi" subtitle="Dari matchmaker Chibi" back="/matchmaking" />
      <div className="px-4 py-4 space-y-3">
        {proposals.length === 0 ? (
          <EmptyState icon={Heart} title="Belum ada rekomendasi" description="Matchmaker akan mengirim rekomendasi setelah program aktif dan preferensimu lengkap." />
        ) : (
          proposals.map((p) => {
            const c = p.counterpart;
            const myTurn = (p.myRole === "CLIENT" && p.status === "SENT_TO_CLIENT") || (p.myRole === "CANDIDATE" && p.status === "SENT_TO_CANDIDATE");
            return (
              <div key={p.id} className={`bg-white rounded-2xl border p-4 space-y-3 ${myTurn ? "border-pink-300 shadow-sm" : "border-[#E6ECF8]"}`}>
                <div className="flex items-center gap-3">
                  <UserAvatar src={c.avatarUrl} name={c.displayName} size="lg" />
                  <div className="flex-1">
                    <p className="text-sm font-extrabold text-[#0B1A7C]">
                      {c.displayName}
                      {c.age ? `, ${c.age}` : ""}
                    </p>
                    <div className="text-[11px] text-[#5B6485] space-y-0.5">
                      {c.city && (
                        <p className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {c.city}
                        </p>
                      )}
                      {c.occupation && (
                        <p className="flex items-center gap-1">
                          <Briefcase className="w-3 h-3" /> {c.occupation}
                        </p>
                      )}
                      {c.education && (
                        <p className="flex items-center gap-1">
                          <GraduationCap className="w-3 h-3" /> {c.education}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-50 text-pink-700">{LABELS.proposalStatus[p.status]}</span>
                </div>
                {p.myRole === "CANDIDATE" && (
                  <p className="text-[11px] text-[#5B6485] bg-pink-50 rounded-xl p-2.5">
                    Seseorang yang dikurasi matchmaker Chibi ingin berkenalan denganmu. Jika kamu setuju, kalian akan dikenalkan.
                  </p>
                )}
                {p.rationale && <p className="text-xs text-[#2E3A63] bg-slate-50 rounded-xl p-2.5 leading-relaxed">“{p.rationale}”</p>}
                {myTurn ? (
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => decide.mutate({ id: p.id, accept: false })} disabled={decide.isPending}>
                      Lewati
                    </Button>
                    <Button className="flex-1 bg-pink-500 hover:bg-pink-600 shadow-pink-500/20" onClick={() => decide.mutate({ id: p.id, accept: true })} disabled={decide.isPending}>
                      Mau kenalan
                    </Button>
                  </div>
                ) : (
                  <p className="text-[10px] text-[#8A93B5]">
                    {p.myDecision === null ? `Berlaku sampai ${dateLabel(p.expiresAt)}` : p.myDecision ? "Kamu menerima" : "Kamu melewati"}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
