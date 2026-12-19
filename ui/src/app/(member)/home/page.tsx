"use client";

import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Calendar, ChevronRight, Crown, Heart, Mail, SlidersHorizontal, Sparkles, Users } from "lucide-react";
import { useAccess } from "@/stores/session";
import { authApi } from "@/lib/auth";
import { errorMessage } from "@/lib/http";
import { useEventList } from "@/hooks/use-events";
import { EventCard } from "@/components/events/EventCard";
import { useMyGroups } from "@/hooks/use-groups";
import { GroupCard } from "@/components/groups/GroupCard";
import { useMyMatchmaking } from "@/hooks/use-matchmaking";
import { Section } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingBlock, Notice } from "@/components/layout/states";
import { dateLabel } from "@/lib/format";

const QUICK = [
  { href: "/explore/members", label: "Discover Members", icon: Users, tone: "bg-[#E3EEFF] text-[#0B63F6]" },
  { href: "/events", label: "Events", icon: Calendar, tone: "bg-[#FFF0E0] text-[#F08A1C]" },
  { href: "/groups", label: "My Groups", icon: Users, tone: "bg-[#EFE6FF] text-[#7C4DFF]" },
  { href: "/matchmaking", label: "Matchmaking", icon: Heart, tone: "bg-[#FFE6EE] text-[#E5337A]" },
];

const PERKS = [
  { icon: Users, label: "View more members" },
  { icon: Calendar, label: "Early access to events" },
  { icon: SlidersHorizontal, label: "Advanced search & filters" },
  { icon: Sparkles, label: "Exclusive benefits" },
];

export default function HomePage() {
  const { me, isPremium } = useAccess();
  const events = useEventList();
  const groups = useMyGroups();
  const mm = useMyMatchmaking();
  const resend = useMutation({ mutationFn: authApi.resendVerification });
  const ent = me!.entitlements;
  const firstName = me!.profile.displayName.split(" ")[0];
  const pendingProposals = (mm.data?.proposals ?? []).filter(
    (p) => (p.myRole === "CLIENT" && p.status === "SENT_TO_CLIENT") || (p.myRole === "CANDIDATE" && p.status === "SENT_TO_CANDIDATE"),
  ).length;

  return (
    <div className="px-4 pb-6 space-y-4">
      <div className="flex gap-3 items-center pt-1">
        <div className="min-w-0 flex-1">
          <h1 className="font-[family-name:var(--font-brand)] text-[clamp(22px,6.5vw,27px)] font-black text-navy leading-tight [overflow-wrap:anywhere]">Hello, {firstName}!&nbsp;👋</h1>
          <p className="text-[13px] text-muted mt-1 leading-relaxed">Temukan teman baru dan ikuti kegiatan seru bersama komunitas Chibi.</p>
        </div>
        <img src="/art/chibi-girl-calendar.jpg" alt="" className="w-[24%] aspect-[7/8] rounded-2xl object-cover" />
      </div>

      {!me!.emailVerified && (
        <Notice tone="info">
          <span className="flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5" /> Verifikasi email {me!.email} agar akunmu lebih aman.
          </span>
          {resend.isSuccess ? <p>Tautan verifikasi baru sudah dikirim.</p> : (
            <button className="font-bold underline" onClick={() => resend.mutate()} disabled={resend.isPending}>
              {resend.isPending ? "Mengirim..." : "Kirim ulang tautan"}
            </button>
          )}
          {resend.error && <p role="alert">{errorMessage(resend.error)}</p>}
        </Notice>
      )}

      {ent.premiumStatus === "GRACE" && ent.graceEndsAt && (
        <Notice tone="warning">
          Premium dalam masa tenggang sampai <b>{dateLabel(ent.graceEndsAt)}</b>. Akses tetap penuh —{" "}
          <Link href="/profile/premium" className="font-bold underline">
            perpanjang sekarang
          </Link>
          .
        </Notice>
      )}

      <div className="rounded-3xl bg-linear-to-br from-[#D6E6FF] to-[#E4EDFF] p-3.5 space-y-3">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 items-center">
          <Crown className="size-8 min-[380px]:size-10 row-span-2 text-amber-500 fill-amber-400" />
          <h2 className="font-[family-name:var(--font-brand)] text-[clamp(16px,4.9vw,21px)] font-black text-navy leading-tight">Chibi Premium</h2>
          <Link href="/profile/premium" className="row-span-2 px-3 h-9 rounded-full bg-primary text-white text-xs font-bold flex items-center gap-1 shadow-md shadow-blue-500/25">
            {isPremium ? "Kelola" : "Upgrade"} <ArrowRight className="size-3.5" />
          </Link>
          <p className="text-[11px] text-body leading-snug">
            {isPremium && ent.currentPeriodEnd ? `Aktif sampai ${dateLabel(ent.currentPeriodEnd)}` : "Buka semua manfaat"}
          </p>
        </div>
        <div className="grid grid-cols-4 gap-1 text-center">
          {PERKS.map(({ icon: Icon, label }) => (
            <div key={label} className="flex flex-col items-center gap-1">
              <span className="w-8 h-8 rounded-full bg-white/80 text-[#0B63F6] flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </span>
              <span className="text-[10px] leading-tight text-body">{label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-3 shadow-[0_2px_10px_rgba(30,70,160,0.06)]">
        {QUICK.map(({ href, label, icon: Icon, tone }) => (
          <Link key={href} href={href} className="relative flex flex-col items-center gap-1.5 text-center">
            <span className={`w-12 h-12 rounded-full flex items-center justify-center ${tone}`}>
              <Icon className="w-5 h-5" />
            </span>
            <span className="text-[10px] min-[390px]:text-[11px] font-semibold text-navy tracking-tight leading-tight">{label}</span>
            {href === "/matchmaking" && pendingProposals > 0 && (
              <span className="absolute top-0 right-2 w-4 h-4 rounded-full bg-[#E5337A] text-white text-[9px] font-bold flex items-center justify-center">{pendingProposals}</span>
            )}
          </Link>
        ))}
      </div>

      <Section
        title="Upcoming Events"
        action={
          <Link href="/events" className="text-xs font-bold text-[#0B63F6] flex items-center">
            See All <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        }
      >
        {events.isLoading ? (
          <LoadingBlock />
        ) : events.isError ? (
          <ErrorState error={events.error} onRetry={() => events.refetch()} />
        ) : events.data?.items.length ? (
          <div className="space-y-3">
            {events.data.items.slice(0, 2).map((e) => (
              <EventCard key={e.id} event={e} compact />
            ))}
          </div>
        ) : (
          <EmptyState icon={Calendar} title="Belum ada event" description="Event baru akan muncul di sini." />
        )}
      </Section>

      <Section
        title="My Groups"
        action={
          <Link href="/groups" className="text-xs font-bold text-[#0B63F6] flex items-center">
            See All <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        }
      >
        {groups.isLoading ? <LoadingBlock /> : groups.isError ? (
          <ErrorState error={groups.error} onRetry={() => groups.refetch()} />
        ) : groups.data?.length ? (
          <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4">
            {groups.data.map((g) => (
              <div key={g.id} className="w-40 shrink-0">
                <GroupCard group={g} />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-white shadow-[0_2px_10px_rgba(30,70,160,0.06)] p-4 text-xs text-[#5B6485]">
            {isPremium ? "Kamu belum bergabung di grup mana pun." : "Bergabung ke grup resmi adalah bagian dari Premium Membership."}{" "}
            <Link href="/groups" className="font-bold text-[#0B63F6]">
              Lihat grup
            </Link>
          </div>
        )}
      </Section>
    </div>
  );
}
