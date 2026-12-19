import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Ban, Check, ChevronLeft, ChevronRight, CircleHelp, Lightbulb } from "lucide-react";
import { GUIDELINES } from "@/lib/guidelines";
import { Wordmark } from "@/components/brand/Brand";

function List({ items, dot }: { items: string[]; dot: string }) {
  return (
    <ul className="space-y-1.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 text-sm text-[#2E3A63] leading-snug">
          <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${dot}`} />
          {t}
        </li>
      ))}
    </ul>
  );
}

export default async function GuidelineDetail({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const i = Number(n);
  const g = GUIDELINES[i - 1];
  if (!g) notFound();
  const nav = "w-11 h-11 rounded-full bg-white shadow flex items-center justify-center text-[#0B63F6]";
  return (
    <div className="flex-1 bg-[#EEF4FF] px-4 pt-4 pb-6 space-y-3.5">
      <div className="flex items-center justify-between">
        <Link href="/guidelines" className="w-10 h-10 rounded-full bg-white shadow flex items-center justify-center text-[#0B1A7C]" aria-label="Kembali">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <Wordmark />
        <div className="w-10" />
      </div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-[0.2em] text-[#5B6485]">COMMUNITY GUIDELINES</p>
          <h1 className="font-[family-name:var(--font-playfair)] text-[30px] leading-tight font-bold text-[#0B1A7C]">
            {i}. {g.title}
          </h1>
          <p className="text-[13px] text-[#5B6485]">{g.short}</p>
        </div>
        <span className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 ${g.tone}`}>
          <g.icon className="w-8 h-8" />
        </span>
      </div>
      <section className="rounded-2xl bg-[#DCE8FF] p-4 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0B1A7C]">
          <span className="w-8 h-8 rounded-full bg-[#0B63F6] text-white flex items-center justify-center">
            <Check className="w-4 h-4" />
          </span>
          What This Means
        </h2>
        <List items={g.means} dot="bg-[#8A93B5]" />
      </section>
      <section className="rounded-2xl bg-[#FFE6EA] p-4 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#D3202A]">
          <Ban className="w-8 h-8" /> Not Allowed
        </h2>
        <List items={g.notAllowed} dot="bg-[#8A93B5]" />
      </section>
      <section className="rounded-2xl bg-[#FFF4D6] p-4 space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#0B1A7C]">
          <span className="w-8 h-8 rounded-lg bg-[#FFE7A3] text-[#F59E0B] flex items-center justify-center">
            <Lightbulb className="w-4 h-4" />
          </span>
          Tips for a Better Community
        </h2>
        <List items={g.tips} dot="bg-[#F59E0B]" />
      </section>
      <div className="flex items-center gap-3">
        {i > 1 ? (
          <Link href={`/guidelines/${i - 1}`} className={nav} aria-label="Sebelumnya">
            <ChevronLeft className="w-5 h-5" />
          </Link>
        ) : (
          <span className={`${nav} opacity-40`}>
            <ChevronLeft className="w-5 h-5" />
          </span>
        )}
        <div className="flex-1 text-center">
          <p className="text-sm text-[#5B6485]">
            {i} of {GUIDELINES.length}
          </p>
          <div className="h-1.5 rounded-full bg-[#DCE3F2] overflow-hidden">
            <div className="h-full bg-[#0B63F6]" style={{ width: `${(i / GUIDELINES.length) * 100}%` }} />
          </div>
        </div>
        {i < GUIDELINES.length ? (
          <Link href={`/guidelines/${i + 1}`} className={nav} aria-label="Berikutnya">
            <ChevronRight className="w-5 h-5" />
          </Link>
        ) : (
          <span className={`${nav} opacity-40`}>
            <ChevronRight className="w-5 h-5" />
          </span>
        )}
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-[0_2px_10px_rgba(30,70,160,0.06)] space-y-2.5">
        <p className="flex items-center gap-2 text-lg font-extrabold text-[#0B1A7C]">
          <CircleHelp className="w-6 h-6 text-[#D3202A]" /> Need Help?
        </p>
        <p className="text-sm text-[#5B6485]">If you see behavior that violates our guidelines, please report it. Our team will review it and take appropriate action.</p>
        <Link href="/safety/report" className="block text-center h-12 leading-[46px] rounded-full border-2 border-[#0B63F6] text-[#0B63F6] font-bold">
          Report a Member →
        </Link>
      </div>
    </div>
  );
}
