"use client";

import Link from "next/link";
import { Check, CalendarHeart, CheckCircle2, ChevronRight, Circle, Heart, ShieldCheck, Sparkles, UserRoundCheck } from "lucide-react";
import { LABELS } from "@/contracts";
import { useCancelEngagement, useCheckoutEngagement, useMyMatchmaking } from "@/hooks/use-matchmaking";
import { ErrorState, LoadingBlock, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { dateLabel, rupiah } from "@/lib/format";
import { useRouter } from "next/navigation";
import { Diamond, Shield, Star, Users } from "lucide-react";

const JOURNEY = ["Profile", "Preferences", "Matching", "Introduction", "Your Journey"];

function Stepper({ current }: { current: number }) {
  return (
    <div className="flex items-start justify-between px-1">
      {JOURNEY.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={label} className="flex-1 flex flex-col items-center relative">
            {i > 0 && <span className={`absolute top-[17px] right-1/2 w-full h-[3px] ${i <= current ? "bg-[#0B63F6]" : "bg-[#DCE3F2]"}`} />}
            <span
              className={`relative z-10 w-[34px] h-[34px] rounded-full flex items-center justify-center text-sm font-extrabold ${
                done ? "bg-[#0B63F6] text-white" : active ? "bg-[#0B63F6] text-white ring-4 ring-[#BFD7FF]" : "bg-[#DCE3F2] text-[#8A93B5]"
              }`}
            >
              {done ? <Check className="w-4 h-4" /> : i + 1}
            </span>
            <span className="text-[10px] font-bold text-[#0B1A7C] mt-1">{label}</span>
            <span className="text-[9px] text-[#8A93B5]">{done ? "Completed" : active ? "In Progress" : "Pending"}</span>
          </div>
        );
      })}
    </div>
  );
}

function Landing() {
  const FEATURES = [
    { icon: Users, tone: "bg-[#E3EEFF] text-[#0B63F6]", title: "Real Community", text: "Meet people from the Chindo community with similar values and interests." },
    { icon: Shield, tone: "bg-[#FFE3E5] text-[#D3202A]", title: "Safe & Private", text: "Your privacy is important. We keep your information safe and secure." },
    { icon: Heart, tone: "bg-[#EFE6FF] text-[#7C4DFF]", title: "Personalized Matching", text: "We match you based on your interests, preferences, and compatibility." },
    { icon: Star, tone: "bg-[#FFF0D0] text-[#F59E0B]", title: "More Than Just Dating", text: "Find friends, activity partners, or someone special — it's up to you." },
  ];
  const HOW = ["Complete Your Profile", "Set Your Preferences", "Get Matched", "Start Connecting"];
  return (
    <div className="space-y-4">
      <div className="relative pr-28">
        <p className="text-[11px] font-bold tracking-[0.2em] text-[#5B6485]">MATCHMAKING SERVICE</p>
        <h2 className="font-[family-name:var(--font-playfair)] text-[clamp(23px,7vw,30px)] font-bold leading-tight text-[#0B1A7C]">
          Meaningful Connections, <span className="text-[#0B63F6] whitespace-nowrap">Real People <span className="text-[#E5337A] text-xl">♥</span></span>
        </h2>
        <p className="text-[13px] text-[#5B6485] mt-1">Let us help you meet compatible friends or someone special from the Chibi community.</p>
        <img src="/art/chibi-girl-matchmaking.jpg" alt="" className="absolute right-0 top-6 w-24 h-28 rounded-2xl object-cover" />
      </div>
      <div className="grid grid-cols-2 gap-px rounded-2xl overflow-hidden bg-[#E6ECF8] shadow-[0_2px_10px_rgba(30,70,160,0.06)]">
        {FEATURES.map(({ icon: Icon, tone, title, text }) => (
          <div key={title} className="bg-white p-3.5 space-y-1.5">
            <span className={`w-10 h-10 rounded-full flex items-center justify-center ${tone}`}>
              <Icon className="w-5 h-5" />
            </span>
            <p className="text-sm font-extrabold text-[#0B1A7C]">{title}</p>
            <p className="text-[11px] text-[#5B6485] leading-snug">{text}</p>
          </div>
        ))}
      </div>
      <h3 className="text-xl font-extrabold text-[#0B1A7C]">How It Works</h3>
      <div className="grid grid-cols-2 gap-2.5">
        {HOW.map((t, i) => (
          <div key={t} className={`rounded-2xl p-3 text-center ${i % 3 === 0 ? "bg-[#E3EEFF]" : "bg-[#FFE6EE]"}`}>
            <span className="inline-flex w-6 h-6 rounded-full bg-[#0B63F6] text-white text-xs font-bold items-center justify-center mb-1">{i + 1}</span>
            <p className="text-xs font-extrabold text-[#0B1A7C]">{t}</p>
          </div>
        ))}
      </div>
      <Link href="/matchmaking/consult" className="h-14 rounded-full bg-[#0B63F6] text-white text-base font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25">
        <Heart className="w-5 h-5" /> Get Started with MatchMaking
      </Link>
      <Link href="/matchmaking/packages" className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_2px_10px_rgba(30,70,160,0.06)]">
        <span className="w-11 h-11 rounded-xl bg-[#E3EEFF] text-[#0B63F6] flex items-center justify-center">
          <Diamond className="w-5 h-5" />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-extrabold text-[#0B1A7C]">Lihat paket Matchmaking</span>
          <span className="block text-xs text-[#5B6485]">Basic Assisted dan Premium Full-Service. Dibeli terpisah dari Premium Membership.</span>
        </span>
        <ChevronRight className="w-5 h-5 text-[#8A93B5]" />
      </Link>
    </div>
  );
}

export default function MatchmakingHubPage() {
  const router = useRouter();
  const { data, isLoading, error, refetch } = useMyMatchmaking();
  const checkout = useCheckoutEngagement();
  const cancel = useCancelEngagement();

  if (isLoading) return <LoadingBlock />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const e = data.engagement && !["COMPLETED", "CANCELLED"].includes(data.engagement.status) ? data.engagement : null;
  const pendingForMe = data.proposals.filter(
    (p) => (p.myRole === "CLIENT" && p.status === "SENT_TO_CLIENT") || (p.myRole === "CANDIDATE" && p.status === "SENT_TO_CANDIDATE"),
  );
  const steps = [
    { done: !!data.consent && !!data.profile, label: "Persetujuan data & profil matchmaking", href: "/matchmaking/profile" },
    { done: !!e, label: "Pilih paket & konsultasi", href: "/matchmaking/packages" },
    { done: e?.status === "ACTIVE" || e?.status === "PAUSED", label: "Pembayaran paket", href: e?.order ? `/orders/${e.order.id}` : "/matchmaking" },
    { done: !!e?.preferences, label: "Isi preferensi pasangan", href: "/matchmaking/preferences" },
    { done: data.introductions.length > 0, label: "Rekomendasi & perkenalan", href: "/matchmaking/matches" },
  ];

  return (
    <div className="pb-6">
      
      <div className="px-4 py-4 space-y-4">
        {!e && <Landing />}
        {e && (
          <div className="space-y-3">
            <h2 className="font-[family-name:var(--font-playfair)] text-[28px] font-bold text-[#0B1A7C]">
              My MatchMaking Journey <span className="text-[#E5337A] text-xl">♥</span>
            </h2>
            <p className="text-[13px] text-[#5B6485]">Track your matchmaking progress and see what&apos;s next on your journey.</p>
            <Stepper current={data.introductions.length > 0 ? 4 : data.proposals.length > 0 ? 3 : e.preferences ? 2 : e.status === "ACTIVE" ? 1 : 0} />
          </div>
        )}

        {pendingForMe.length > 0 && (
          <Link href="/matchmaking/matches" className="flex items-center gap-3 rounded-2xl bg-white border-2 border-pink-200 p-3.5">
            <Sparkles className="w-5 h-5 text-pink-500" />
            <span className="flex-1 text-xs font-bold text-[#0B1A7C]">{pendingForMe.length} rekomendasi menunggu keputusanmu</span>
            <ChevronRight className="w-4 h-4 text-slate-300" />
          </Link>
        )}

        {e && (
          <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-bold text-[#8A93B5] uppercase">Program kamu</p>
                <h3 className="text-sm font-extrabold text-[#0B1A7C]">{e.product.name}</h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-pink-50 text-pink-700 border border-pink-200">
                {LABELS.engagementStatus[e.status]}
              </span>
            </div>
            {e.matchmaker ? (
              <div className="flex items-center gap-2.5 bg-slate-50 rounded-xl p-2.5">
                <UserAvatar src={e.matchmaker.avatarUrl} name={e.matchmaker.displayName} size="sm" />
                <div>
                  <p className="text-[10px] text-[#8A93B5]">Matchmaker kamu</p>
                  <p className="text-xs font-bold text-[#0B1A7C]">{e.matchmaker.displayName}</p>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-[#5B6485]">Matchmaker akan ditugaskan setelah konsultasi & pembayaran.</p>
            )}
            {e.status === "ACTIVE" && e.endsAt && (
              <p className="text-[11px] text-[#5B6485]">
                Perkenalan terpakai {e.introsUsed}/{e.introQuota} · berlaku sampai {dateLabel(e.endsAt)}
              </p>
            )}
            {e.status === "CONSULTATION" && (
              <div className="space-y-2">
                {(checkout.error || cancel.error) && <ErrorState error={checkout.error ?? cancel.error} />}
                <Notice tone="info">Tim kami akan menghubungimu untuk konsultasi. Lanjutkan pembayaran {rupiah(e.product.price)} kapan saja.</Notice>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => cancel.mutate(e.id)} disabled={cancel.isPending}>
                    Batalkan
                  </Button>
                  <Button
                    className="flex-1"
                    disabled={checkout.isPending}
                    onClick={() => checkout.mutate(e.id, { onSuccess: (order) => router.push(`/orders/${order.id}`) })}
                  >
                    Bayar paket
                  </Button>
                </div>
              </div>
            )}
            {e.status === "AWAITING_PAYMENT" && e.order && (
              <Link href={`/orders/${e.order.id}`} className="block text-center h-10 leading-10 rounded-full bg-[#0B63F6] text-white text-xs font-bold">
                Lihat invoice {e.order.invoiceNo}
              </Link>
            )}
          </div>
        )}

        {e && <div className="bg-white rounded-2xl shadow-[0_2px_10px_rgba(30,70,160,0.06)] p-4 space-y-1">
          <h3 className="text-xs font-bold text-[#0B1A7C] mb-1">Perjalananmu</h3>
          {steps.map((s, i) => (
            <Link key={s.label} href={s.href} className="flex items-center gap-3 py-2">
              {s.done ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Circle className="w-5 h-5 text-slate-300" />}
              <span className={`flex-1 text-xs ${s.done ? "text-[#5B6485] line-through" : "font-bold text-[#2E3A63]"}`}>
                {i + 1}. {s.label}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-300" />
            </Link>
          ))}
        </div>}

        {e && <div className="grid grid-cols-2 gap-2.5">
          <Link href="/matchmaking/matches" className="rounded-2xl bg-white border border-[#E6ECF8] p-3 space-y-1">
            <UserRoundCheck className="w-5 h-5 text-pink-500" />
            <p className="text-xs font-bold text-[#0B1A7C]">Rekomendasi</p>
            <p className="text-[10px] text-[#5B6485]">{data.proposals.length} total</p>
          </Link>
          <Link href="/matchmaking/scheduled" className="rounded-2xl bg-white border border-[#E6ECF8] p-3 space-y-1">
            <CalendarHeart className="w-5 h-5 text-pink-500" />
            <p className="text-xs font-bold text-[#0B1A7C]">Perkenalan</p>
            <p className="text-[10px] text-[#5B6485]">{data.introductions.length} terjadwal / berjalan</p>
          </Link>
        </div>}

        <Notice tone="info">
          <span className="flex items-center gap-1.5 font-bold">
            <ShieldCheck className="w-3.5 h-3.5" /> Data matchmaking dijaga ketat
          </span>
          Hanya kamu dan matchmaker yang ditugaskan yang bisa melihat profil & preferensimu. Setiap akses tercatat.
        </Notice>
      </div>
    </div>
  );
}
