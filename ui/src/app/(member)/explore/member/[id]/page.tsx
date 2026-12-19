"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Ban, Briefcase, Crown, Flag, MapPin, MessageCircle, Users } from "lucide-react";
import { useMember, useBlockActions } from "@/hooks/use-profile";
import { useStartDirect } from "@/hooks/use-chat";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState, LoadingBlock, Notice } from "@/components/layout/states";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { errorMessage } from "@/lib/http";
import { dateLabel } from "@/lib/format";

export default function MemberProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: m, isLoading, error, refetch } = useMember(id);
  const start = useStartDirect();
  const { block, unblock } = useBlockActions();
  const paramsQuery = useSearchParams();
  const [open, setOpen] = useState(paramsQuery.get("compose") === "1");
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  if (isLoading) return <LoadingBlock />;
  if (error || !m)
    return (
      <>
        <PageHeader title="Profil member" back />
        <ErrorState error={error} onRetry={() => refetch()} />
      </>
    );

  const send = () => {
    start.mutate({ toUserId: m.userId, body }, {
      onSuccess: (res) => {
        setOpen(false);
        setBody("");
        if (res.kind === "CONVERSATION" && res.conversationId) router.push(`/chat/${res.conversationId}`);
        else setNotice(`Permintaan pesan terkirim. ${m.displayName} perlu menerimanya sebelum kalian bisa chat.`);
      },
    });
  };

  return (
    <div className="pb-6">
      <PageHeader title={m.displayName} subtitle={m.username ? `@${m.username}` : undefined} back />
      <div className="px-4 py-4 space-y-4">
        {notice && <Notice tone="info">{notice}</Notice>}
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 text-center space-y-2">
          <UserAvatar src={m.avatarUrl} name={m.displayName} size="xl" verified={m.isVerified} className="mx-auto" />
          <h2 className="text-base font-extrabold text-[#0B1A7C] flex items-center justify-center gap-1.5">
            {m.displayName}
            {m.isPremium && <Crown className="w-4 h-4 text-amber-500 fill-amber-400" />}
          </h2>
          <div className="flex flex-wrap justify-center gap-3 text-[11px] text-[#5B6485]">
            {m.occupation && (
              <span className="flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5" /> {m.occupation}
              </span>
            )}
            {m.city && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {m.city}
              </span>
            )}
          </div>
          <p className="text-[10px] text-[#8A93B5]">Member sejak {dateLabel(m.memberSince)}</p>
          {m.bio && <p className="text-xs text-[#2E3A63] leading-relaxed pt-1">{m.bio}</p>}
          <div className="flex flex-wrap justify-center gap-1.5 pt-1">
            {m.statusTags.map((t) => (
              <span key={t} className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                {t}
              </span>
            ))}
          </div>
        </div>

        {m.photos.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5">
            {m.photos.map((p) => (
              <img key={p.id} src={p.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
            ))}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2">
          <h3 className="text-xs font-bold text-[#0B1A7C]">Minat</h3>
          <div className="flex flex-wrap gap-1.5">
            {m.interests.map((i) => (
              <span key={i.id} className="px-2.5 py-1 rounded-full bg-[#E3EEFF] text-[#0B63F6] text-[10px] font-bold">
                {i.name}
              </span>
            ))}
          </div>
          {m.sharedGroups.length > 0 && (
            <p className="text-[11px] text-[#5B6485] flex items-center gap-1 pt-1">
              <Users className="w-3.5 h-3.5" /> Grup yang sama: {m.sharedGroups.map((g) => g.name).join(", ")}
            </p>
          )}
        </div>

        {m.isBlockedByMe ? (
          <Button variant="outline" className="w-full" onClick={() => unblock.mutate(m.userId)}>
            Buka blokir
          </Button>
        ) : m.canMessage ? (
          <Button size="lg" className="w-full" onClick={() => setOpen(true)}>
            <MessageCircle className="w-4 h-4 mr-1.5" />
            {m.messageWillBeRequest ? "Kirim permintaan pesan" : "Kirim pesan"}
          </Button>
        ) : (
          <Notice tone="info">{m.displayName} tidak menerima pesan baru.</Notice>
        )}

        <div className="flex gap-2">
          <Link
            href={`/safety/report?userId=${m.userId}&name=${encodeURIComponent(m.displayName)}`}
            className="flex-1 h-10 rounded-full border border-[#E6ECF8] bg-white text-[11px] font-bold text-[#5B6485] flex items-center justify-center gap-1.5"
          >
            <Flag className="w-3.5 h-3.5" /> Laporkan
          </Link>
          {!m.isBlockedByMe && (
            <button
              onClick={() => confirm(`Blokir ${m.displayName}? Kalian tidak akan bisa saling melihat atau mengirim pesan.`) && block.mutate(m.userId)}
              className="flex-1 h-10 rounded-full border border-red-200 bg-white text-[11px] font-bold text-red-600 flex items-center justify-center gap-1.5"
            >
              <Ban className="w-3.5 h-3.5" /> Blokir
            </button>
          )}
        </div>
      </div>

      <Sheet open={open && m.canMessage && !m.isBlockedByMe} onOpenChange={setOpen}>
        <SheetHeader onClose={() => setOpen(false)}>
          <SheetTitle>Pesan untuk {m.displayName}</SheetTitle>
          <SheetDescription>
            {m.messageWillBeRequest
              ? "Pesan pertama dikirim sebagai permintaan. Upgrade Premium untuk mengirim langsung."
              : "Mulai percakapan dengan sapaan yang ramah."}
          </SheetDescription>
        </SheetHeader>
        {start.error && <Notice tone="error">{errorMessage(start.error)}</Notice>}
        <Textarea aria-label="Isi pesan" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Hai! Salam kenal..." maxLength={1000} />
        <Button size="lg" className="w-full" onClick={send} disabled={!body.trim() || start.isPending}>
          {start.isPending ? "Mengirim..." : "Kirim"}
        </Button>
      </Sheet>
    </div>
  );
}
